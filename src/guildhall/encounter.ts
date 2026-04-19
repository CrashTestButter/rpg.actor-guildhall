import { getDb } from "../db/index.js";
import { getSceneCharacters, updateSceneCharacterStats } from "../scene/manager.js";
import { getOrCreatePlayerAsync, addExp, addGold, addGuildExp } from "./player.js";
import { writeStatsToPds } from "./pds-sync.js";

export interface RewardCore {
  monsterXp: number;
  monsterGold: number;
  monsterGuildXp: number;
}

export interface EncounterRewards extends RewardCore {
  monsterName: string;    // first monster (for simple display)
  monsterDr: number;      // first monster DR
  monsters: { name: string; dr: number }[];  // all monsters in encounter
  partySize: number;
  medianLevel: number;
  suggestedDr: number;
}

export interface MonsterRmmz {
  level: number;
  class: string;
  xp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  tp: number;
  maxTp: number;
  atk: number;
  def: number;
  mat: number;
  mdf: number;
  agi: number;
  luk: number;
  hit: number;
  eva: number;
  cri: number;
}

export interface MonsterMeta {
  gold: number;
  itemsDropped: string[];
  location: string | null;
  specialAttacks: string[];
}

export interface MonsterSprites {
  battle: string | null;
  dungeon: string | null;
  sheet: string | null;
  meta: Record<string, unknown> | null;
  credits: Record<string, unknown> | null;
}

export interface MonsterCollection {
  id: number;
  name: string;
  copyright: string | null;
  license: string | null;
  color: string | null;
}

export interface MonsterApiResponse {
  id: number;
  name: string;
  dr: number;
  rmmz: MonsterRmmz;
  meta: MonsterMeta;
  sprites: MonsterSprites;
  collection?: MonsterCollection | null;
  createdAt: string;
  updatedAt: string;
}

/** MonsterApiResponse enriched with the source API base URL for sprite construction in the frontend. */
export interface EncounterMonster extends MonsterApiResponse {
  _apiBase: string;
}

const MONSTER_API_VERSION = "v2";

function monsterUrl(apiBase: string, path: string): string {
  return `${apiBase}/api/${MONSTER_API_VERSION}/monsters${path}`;
}

// --- Pending encounter state (SQLite-backed, survives restarts) ---------------

export function setPendingEncounter(channel: string, rewards: EncounterRewards): void {
  getDb()
    .query(`INSERT OR REPLACE INTO pending_encounters (channel, rewards_json) VALUES (?, ?)`)
    .run(channel, JSON.stringify(rewards));
}

export function takePendingEncounter(channel: string): EncounterRewards | null {
  const row = getDb()
    .query(`SELECT rewards_json FROM pending_encounters WHERE channel = ?`)
    .get(channel) as { rewards_json: string } | null;
  if (!row) return null;
  getDb().query(`DELETE FROM pending_encounters WHERE channel = ?`).run(channel);
  return JSON.parse(row.rewards_json) as EncounterRewards;
}

// --- Monster fetching ---------------------------------------------------------

export async function fetchMonster(apiBase: string, monsterId?: string): Promise<MonsterApiResponse | null> {
  if (monsterId) {
    const res = await fetch(monsterUrl(apiBase, `/${monsterId}`));
    if (!res.ok) return null;
    return res.json() as Promise<MonsterApiResponse>;
  }
  const countRes = await fetch(monsterUrl(apiBase, "?limit=1"));
  if (!countRes.ok) return null;
  const { total = 1 } = await countRes.json() as { total: number };
  const offset = Math.floor(Math.random() * total);
  const listRes = await fetch(monsterUrl(apiBase, `?limit=1&offset=${offset}`));
  if (!listRes.ok) return null;
  const { monsters } = await listRes.json() as { monsters: MonsterApiResponse[] };
  if (!monsters?.[0]) return null;
  const detailRes = await fetch(monsterUrl(apiBase, `/${monsters[0].id}`));
  if (!detailRes.ok) return null;
  return detailRes.json() as Promise<MonsterApiResponse>;
}

export async function fetchEncounterMonsters(
  apiBase: string,
  opts: { count?: number; minDr?: number; maxDr?: number; monsterIds?: string[] }
): Promise<MonsterApiResponse[]> {
  const { count = 1, minDr, maxDr, monsterIds } = opts;

  if (monsterIds && monsterIds.length > 0) {
    const results = await Promise.all(
      monsterIds.map(async (id) => {
        const res = await fetch(monsterUrl(apiBase, `/${id}`));
        return res.ok ? (res.json() as Promise<MonsterApiResponse>) : null;
      })
    );
    return results.filter((m): m is MonsterApiResponse => m !== null);
  }

  const params = new URLSearchParams({ count: String(count) });
  if (minDr != null) params.set("min_dr", String(minDr));
  if (maxDr != null) params.set("max_dr", String(maxDr));
  const res = await fetch(`${apiBase}/api/v2/encounters?${params}`);
  if (!res.ok) return [];
  const data = (await res.json()) as { monsters?: MonsterApiResponse[] };
  return data.monsters ?? [];
}

// --- Party building -----------------------------------------------------------

export async function buildEncounterParty(channel: string) {
  const party = [];
  for (const ch of getSceneCharacters(channel)) {
    if (!ch.did) continue;
    const player = await getOrCreatePlayerAsync(ch.did);
    party.push({
      name: ch.displayName || ch.handle,
      did: ch.did,
      spriteUrl: ch.spriteUrl,
      rmmz: {
        hp: player.currentHp,
        maxHp: player.stats.mhp,
        mp: player.currentMp,
        maxMp: player.stats.mmp,
        atk: player.stats.atk,
        def: player.stats.def,
        mat: player.stats.mat,
        mdf: player.stats.mdf,
        agi: player.stats.agi,
        luk: player.stats.luk,
        hit: 95,
        eva: 5,
        cri: 4,
      },
      guildhall: { level: player.level, guildTier: player.guildTier },
    });
  }
  return party;
}

export async function buildEncounterPartyFromParticipants(
  channel: string,
  participants: Map<string, { displayName: string; spriteUrl: string | null }>
) {
  const party = [];
  for (const ch of getSceneCharacters(channel)) {
    if (!ch.did) continue;
    if (!participants.has(ch.twitchUser)) continue;
    const player = await getOrCreatePlayerAsync(ch.did);
    party.push({
      name: ch.displayName || ch.handle,
      did: ch.did,
      spriteUrl: ch.spriteUrl,
      rmmz: {
        hp: player.currentHp,
        maxHp: player.stats.mhp,
        mp: player.currentMp,
        maxMp: player.stats.mmp,
        atk: player.stats.atk,
        def: player.stats.def,
        mat: player.stats.mat,
        mdf: player.stats.mdf,
        agi: player.stats.agi,
        luk: player.stats.luk,
        hit: 95,
        eva: 5,
        cri: 4,
      },
      guildhall: { level: player.level, guildTier: player.guildTier },
    });
  }
  return party;
}

// --- Reward calculation -------------------------------------------------------

export function calculateMonsterRewards(monster: MonsterApiResponse): RewardCore {
  const rmmz = monster.rmmz;
  const hp = rmmz.maxHp || 100;
  return {
    monsterXp: rmmz.xp ?? Math.floor(hp / 3),
    monsterGold: monster.meta.gold ?? Math.floor(hp / 5),
    monsterGuildXp: Math.floor(hp / 4),
  };
}

export function calculateEncounterRewards(monsters: MonsterApiResponse[]): RewardCore {
  return monsters.reduce(
    (acc, m) => {
      const r = calculateMonsterRewards(m);
      return {
        monsterXp: acc.monsterXp + r.monsterXp,
        monsterGold: acc.monsterGold + r.monsterGold,
        monsterGuildXp: acc.monsterGuildXp + r.monsterGuildXp,
      };
    },
    { monsterXp: 0, monsterGold: 0, monsterGuildXp: 0 }
  );
}

// --- Reward distribution ------------------------------------------------------

export async function awardEncounterRewards(channel: string, rewards: RewardCore) {
  const results = [];
  for (const ch of getSceneCharacters(channel)) {
    if (!ch.did) continue;
    await getOrCreatePlayerAsync(ch.did);
    const expResult = addExp(ch.did, rewards.monsterXp);
    addGold(ch.did, rewards.monsterGold);
    const tierResult = addGuildExp(ch.did, rewards.monsterGuildXp);
    results.push({
      name: ch.displayName || ch.handle,
      did: ch.did,
      xpGained: rewards.monsterXp,
      goldGained: rewards.monsterGold,
      guildXpGained: rewards.monsterGuildXp,
      leveledUp: expResult.levelsGained > 0,
      newLevel: expResult.player.level,
      tieredUp: tierResult.tierChanged,
      newTier: tierResult.newTier,
    });
    updateSceneCharacterStats(channel, ch.did, {
      level: tierResult.player.level,
      guildTier: tierResult.newTier,
    });
    writeStatsToPds(ch.did, tierResult.player).catch((err: unknown) =>
      console.error(`[pds-sync] failed for ${ch.did}:`, err instanceof Error ? err.message : String(err))
    );
  }
  return results;
}
