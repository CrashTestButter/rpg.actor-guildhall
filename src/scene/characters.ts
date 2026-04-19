import { getDb } from "../db/index.js";
import { sceneBus } from "./bus.js";
import { getChannelConfig } from "./config.js";
import type { ResolvedCharacter } from "../character/resolver.js";
import type { SceneCharacter, SceneEvent } from "./types.js";

interface SceneRow {
  channel: string;
  twitch_user: string;
  did: string | null;
  handle: string;
  display_name: string | null;
  sprite_url: string | null;
  position: number;
  level: number;
  guild_tier: string;
}

function rowToSceneCharacter(r: SceneRow): SceneCharacter {
  return {
    twitchUser: r.twitch_user,
    handle: r.handle,
    displayName: r.display_name,
    did: r.did,
    spriteUrl: r.sprite_url,
    position: r.position,
    level: r.level ?? 1,
    guildTier: r.guild_tier ?? "G",
  };
}

function nextPosition(channel: string): number {
  const existing = getDb()
    .query("SELECT position FROM scene_characters WHERE channel = ? ORDER BY position")
    .all(channel) as { position: number }[];

  const taken = new Set(existing.map((r) => r.position));
  for (let i = 0; i < 20; i++) {
    if (!taken.has(i)) return i;
  }
  return existing.length;
}

export function getSceneCharacters(channel: string): SceneCharacter[] {
  const rows = getDb()
    .query("SELECT * FROM scene_characters WHERE channel = ? ORDER BY position")
    .all(channel) as SceneRow[];
  return rows.map(rowToSceneCharacter);
}

export function joinScene(
  channel: string,
  twitchUser: string,
  character: ResolvedCharacter,
  playerStats?: { level: number; guildTier: string }
): SceneCharacter | null {
  const cfg = getChannelConfig(channel);
  const current = getSceneCharacters(channel);
  const level = playerStats?.level ?? 1;
  const guildTier = playerStats?.guildTier ?? "G";

  const existing = current.find((c) => c.twitchUser === twitchUser);
  if (existing) {
    getDb()
      .query(
        `UPDATE scene_characters SET did = ?, handle = ?, display_name = ?, sprite_url = ?, level = ?, guild_tier = ?
         WHERE channel = ? AND twitch_user = ?`
      )
      .run(character.did, character.handle, character.displayName, character.spriteUrl, level, guildTier, channel, twitchUser);

    const updated: SceneCharacter = { ...existing, did: character.did, handle: character.handle, displayName: character.displayName, spriteUrl: character.spriteUrl, level, guildTier };
    sceneBus.emit(channel, { type: "join", channel, character: updated } as SceneEvent);
    return updated;
  }

  const sc = getDb().transaction(() => {
    const count = (getDb().query("SELECT COUNT(*) as c FROM scene_characters WHERE channel = ?").get(channel) as { c: number }).c;
    if (count >= cfg.max_characters) return null;

    const position = nextPosition(channel);
    getDb()
      .query(
        `INSERT INTO scene_characters (channel, twitch_user, did, handle, display_name, sprite_url, position, level, guild_tier)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(channel, twitchUser, character.did, character.handle, character.displayName, character.spriteUrl, position, level, guildTier);

    return { twitchUser, handle: character.handle, displayName: character.displayName, did: character.did, spriteUrl: character.spriteUrl, position, level, guildTier } as SceneCharacter;
  })();

  if (!sc) return null;
  sceneBus.emit(channel, { type: "join", channel, character: sc } as SceneEvent);
  return sc;
}

export function leaveScene(channel: string, twitchUser: string): boolean {
  const row = getDb()
    .query("SELECT * FROM scene_characters WHERE channel = ? AND twitch_user = ?")
    .get(channel, twitchUser) as SceneRow | null;

  if (!row) return false;

  getDb()
    .query("DELETE FROM scene_characters WHERE channel = ? AND twitch_user = ?")
    .run(channel, twitchUser);

  sceneBus.emit(channel, { type: "leave", channel, character: rowToSceneCharacter(row) } as SceneEvent);
  return true;
}

export function updateSceneCharacterStats(
  channel: string,
  did: string,
  stats: { level: number; guildTier: string }
): void {
  getDb()
    .query(`UPDATE scene_characters SET level = ?, guild_tier = ? WHERE channel = ? AND did = ?`)
    .run(stats.level, stats.guildTier, channel, did);
}
