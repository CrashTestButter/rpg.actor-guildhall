import { getDb } from "../db/index.js";

export interface ResolvedCharacter {
  did: string;
  handle: string;
  displayName: string | null;
  spriteUrl: string | null;
  spriteMeta: { rows: number; columns: number; frames: number } | null;
}

interface CacheRow {
  did: string;
  handle: string;
  display_name: string | null;
  sprite_url: string | null;
  sprite_meta: string | null;
  cached_at: string;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_SPRITE_META = { rows: 4, columns: 3, frames: 12 } as const;

// --- Cache ---

function getCached(handle: string): ResolvedCharacter | null {
  const row = getDb()
    .query("SELECT * FROM character_cache WHERE handle = ?")
    .get(handle) as CacheRow | null;
  if (!row) return null;
  const age = Date.now() - new Date(row.cached_at + "Z").getTime();
  if (age >= CACHE_TTL_MS) return null;
  return {
    did: row.did,
    handle: row.handle,
    displayName: row.display_name,
    spriteUrl: row.sprite_url,
    spriteMeta: row.sprite_meta ? JSON.parse(row.sprite_meta) : null,
  };
}

function cacheCharacter(character: ResolvedCharacter): void {
  getDb()
    .query(
      `INSERT OR REPLACE INTO character_cache (did, handle, display_name, sprite_url, sprite_meta, cached_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`
    )
    .run(
      character.did,
      character.handle,
      character.displayName,
      character.spriteUrl,
      character.spriteMeta ? JSON.stringify(character.spriteMeta) : null
    );
}

// --- Resolution steps ---

async function searchRpgActor(handle: string): Promise<{ did: string; displayName: string | null } | null> {
  try {
    const res = await fetch(`https://rpg.actor/api/search?q=${encodeURIComponent(handle)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: { did: string; handle: string; displayName?: string }[] };
    const match = data.results?.find((r) => r.handle.toLowerCase() === handle.toLowerCase());
    if (!match) return null;
    return { did: match.did, displayName: match.displayName || null };
  } catch {
    return null;
  }
}

async function resolveHandleAtProto(handle: string): Promise<string | null> {
  try {
    const res = await fetch(`https://bsky.social/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(handle)}`);
    if (!res.ok) return null;
    return ((await res.json()) as { did: string }).did;
  } catch {
    return null;
  }
}

async function resolvePdsEndpoint(did: string): Promise<string | null> {
  try {
    const res = await fetch(`https://plc.directory/${did}`);
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    return data?.service?.find((s: any) => s.id === "#atproto_pds")?.serviceEndpoint || null;
  } catch {
    return null;
  }
}

async function fetchPdsDisplayName(pds: string, did: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${pds}/xrpc/com.atproto.repo.getRecord?repo=${encodeURIComponent(did)}&collection=app.bsky.actor.profile&rkey=self`
    );
    if (!res.ok) return null;
    return ((await res.json()) as any)?.value?.displayName || null;
  } catch {
    return null;
  }
}

async function checkSprite(did: string, pds: string | null): Promise<string | null> {
  const url = `https://rpg.actor/api/sprite/normalized?did=${encodeURIComponent(did)}`;
  try {
    if ((await fetch(url, { method: "HEAD" })).ok) return url;
  } catch {}

  if (pds) {
    try {
      const res = await fetch(
        `${pds}/xrpc/com.atproto.repo.getRecord?repo=${encodeURIComponent(did)}&collection=actor.rpg.sprite&rkey=self`
      );
      if (res.ok) return url;
    } catch {}
  }
  return null;
}

// --- Public API ---

export async function resolveCharacter(handle: string): Promise<ResolvedCharacter | null> {
  const cached = getCached(handle);
  if (cached) return cached;

  try {
    let did: string | null = null;
    let displayName: string | null = null;

    const fromRegistry = await searchRpgActor(handle);
    if (fromRegistry) {
      did = fromRegistry.did;
      displayName = fromRegistry.displayName;
    } else {
      did = await resolveHandleAtProto(handle);
    }

    if (!did) return null;

    const pds = await resolvePdsEndpoint(did);
    if (!displayName && pds) displayName = await fetchPdsDisplayName(pds, did);
    const spriteUrl = await checkSprite(did, pds);

    const character: ResolvedCharacter = {
      did,
      handle,
      displayName,
      spriteUrl,
      spriteMeta: spriteUrl ? DEFAULT_SPRITE_META : null,
    };

    cacheCharacter(character);
    return character;
  } catch (err: unknown) {
    console.error(`[resolver] failed to resolve ${handle}:`, err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function loadNpcPool(count: number = 20): Promise<ResolvedCharacter[]> {
  try {
    const res = await fetch("https://rpg.actor/api/actors/full");
    if (!res.ok) return [];

    const data = (await res.json()) as {
      actors: {
        did: string;
        handle?: string;
        displayName?: string;
        hasSprite?: boolean;
        sprite?: { url?: string };
      }[];
    };

    const pool = data.actors
      .filter((a) => a.hasSprite && a.sprite?.url)
      .slice(0, count)
      .map((a) => ({
        did: a.did,
        handle: a.handle || a.did.slice(0, 20),
        displayName: a.displayName || null,
        spriteUrl: `https://rpg.actor/api/sprite/normalized?did=${encodeURIComponent(a.did)}`,
        spriteMeta: DEFAULT_SPRITE_META,
      }));

    console.log(`[resolver] loaded ${pool.length} NPCs with sprites`);
    return pool;
  } catch (err: unknown) {
    console.error("[resolver] failed to load NPC pool:", err instanceof Error ? err.message : String(err));
    return [];
  }
}
