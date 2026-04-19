// Player stat persistence - CRUD + leveling logic

import { getDb } from "../db/index.js";
import {
  allStatsAtLevel,
  levelForExp,
  totalExpForLevel,
  expToNextLevel,
  tierForGuildExp,
  nextTierThreshold,
  type DerivedStats,
  type GuildTier,
} from "./stats.js";

export interface PlayerStats {
  did: string;
  level: number;
  exp: number;
  gold: number;
  guildExp: number;
  guildTier: GuildTier;
  currentHp: number;
  currentMp: number;
  createdAt: string;
  updatedAt: string;
}

export interface FullPlayerStats extends PlayerStats {
  stats: DerivedStats;
  expToNext: number;
  nextTierThreshold: number | null;
}

// --- Read ---

export function getPlayer(did: string): PlayerStats | null {
  const row = getDb()
    .query(
      `SELECT did, level, exp, gold, guild_exp, guild_tier,
              current_hp, current_mp, created_at, updated_at
       FROM player_stats WHERE did = ?`
    )
    .get(did) as any;
  if (!row) return null;
  return rowToPlayer(row);
}

export function getFullPlayer(did: string): FullPlayerStats | null {
  const player = getPlayer(did);
  if (!player) return null;
  return enrichPlayer(player);
}

// --- Create ---

export function createPlayer(did: string): FullPlayerStats {
  const stats = allStatsAtLevel(1);
  getDb()
    .query(
      `INSERT INTO player_stats (did, level, exp, gold, guild_exp, guild_tier, current_hp, current_mp)
       VALUES (?, 1, 0, 0, 0, 'G', ?, ?)`
    )
    .run(did, stats.mhp, stats.mmp);
  return getFullPlayer(did)!;
}

export function getOrCreatePlayer(did: string): FullPlayerStats {
  return getFullPlayer(did) ?? createPlayer(did);
}

/**
 * Always fetches from PDS and updates local DB. PDS is the source of truth.
 * Falls back to local DB if PDS fetch fails, or creates fresh if nothing exists.
 */
export async function getOrCreatePlayerAsync(did: string): Promise<FullPlayerStats> {
  try {
    const { readStatsFromPds } = await import("./pds-sync.js");
    const { guildhall } = await readStatsFromPds(did);
    if (guildhall) {
      const stats = allStatsAtLevel(guildhall.level);
      getDb()
        .query(
          `INSERT OR REPLACE INTO player_stats
           (did, level, exp, gold, guild_exp, guild_tier, current_hp, current_mp, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        )
        .run(
          did,
          guildhall.level,
          guildhall.exp,
          guildhall.gold,
          guildhall.guildExp,
          guildhall.guildTier,
          Math.min(guildhall.currentHp, stats.mhp),
          Math.min(guildhall.currentMp, stats.mmp)
        );
      console.log(`[guildhall] synced stats from PDS for ${did} (Lv.${guildhall.level} ${guildhall.guildTier}-Tier)`);
      return getFullPlayer(did)!;
    }
  } catch (err) {
    console.log(`[guildhall] PDS fetch failed for ${did}, using local:`, (err as Error).message);
  }

  // PDS had no guildhall data or fetch failed - use local or create fresh
  return getOrCreatePlayer(did);
}

// --- Reset ---

export function resetPlayer(did: string): FullPlayerStats {
  const stats = allStatsAtLevel(1);
  getDb()
    .query(
      `INSERT OR REPLACE INTO player_stats
       (did, level, exp, gold, guild_exp, guild_tier, current_hp, current_mp, updated_at)
       VALUES (?, 1, 0, 0, 0, 'G', ?, ?, datetime('now'))`
    )
    .run(did, stats.mhp, stats.mmp);
  return getFullPlayer(did)!;
}

// --- EXP + Level Up ---

export interface LevelUpResult {
  player: FullPlayerStats;
  levelsGained: number;
  oldLevel: number;
}

export function addExp(did: string, amount: number): LevelUpResult {
  const player = getPlayer(did);
  if (!player) throw new Error(`Player not found: ${did}`);

  const oldLevel = player.level;
  const newExp = player.exp + amount;
  const newLevel = levelForExp(newExp);
  const levelsGained = newLevel - oldLevel;

  // On level up: heal to new max HP/MP
  let hp = player.currentHp;
  let mp = player.currentMp;
  if (levelsGained > 0) {
    const newStats = allStatsAtLevel(newLevel);
    hp = newStats.mhp;
    mp = newStats.mmp;
  }

  getDb()
    .query(
      `UPDATE player_stats
       SET exp = ?, level = ?, current_hp = ?, current_mp = ?,
           updated_at = datetime('now')
       WHERE did = ?`
    )
    .run(newExp, newLevel, hp, mp, did);

  return {
    player: getFullPlayer(did)!,
    levelsGained,
    oldLevel,
  };
}

// --- Gold ---

export function addGold(did: string, amount: number): PlayerStats {
  getDb()
    .query(
      `UPDATE player_stats
       SET gold = gold + ?, updated_at = datetime('now')
       WHERE did = ?`
    )
    .run(amount, did);
  return getPlayer(did)!;
}

// --- Guild EXP + Tier Up ---

export interface TierUpResult {
  player: FullPlayerStats;
  oldTier: GuildTier;
  newTier: GuildTier;
  tierChanged: boolean;
}

export function addGuildExp(did: string, amount: number): TierUpResult {
  const player = getPlayer(did);
  if (!player) throw new Error(`Player not found: ${did}`);

  const oldTier = player.guildTier;
  const newGuildExp = player.guildExp + amount;
  const newTier = tierForGuildExp(newGuildExp);

  getDb()
    .query(
      `UPDATE player_stats
       SET guild_exp = ?, guild_tier = ?, updated_at = datetime('now')
       WHERE did = ?`
    )
    .run(newGuildExp, newTier, did);

  return {
    player: getFullPlayer(did)!,
    oldTier,
    newTier,
    tierChanged: oldTier !== newTier,
  };
}

// --- HP/MP ---

export function setHp(did: string, hp: number): void {
  const stats = allStatsAtLevel(getPlayer(did)!.level);
  const clamped = Math.max(0, Math.min(hp, stats.mhp));
  getDb()
    .query(`UPDATE player_stats SET current_hp = ?, updated_at = datetime('now') WHERE did = ?`)
    .run(clamped, did);
}

export function setMp(did: string, mp: number): void {
  const stats = allStatsAtLevel(getPlayer(did)!.level);
  const clamped = Math.max(0, Math.min(mp, stats.mmp));
  getDb()
    .query(`UPDATE player_stats SET current_mp = ?, updated_at = datetime('now') WHERE did = ?`)
    .run(clamped, did);
}

export function healFull(did: string): void {
  const player = getPlayer(did);
  if (!player) return;
  const stats = allStatsAtLevel(player.level);
  getDb()
    .query(
      `UPDATE player_stats SET current_hp = ?, current_mp = ?, updated_at = datetime('now') WHERE did = ?`
    )
    .run(stats.mhp, stats.mmp, did);
}

// --- Helpers ---

function rowToPlayer(row: any): PlayerStats {
  return {
    did: row.did,
    level: row.level,
    exp: row.exp,
    gold: row.gold,
    guildExp: row.guild_exp,
    guildTier: row.guild_tier as GuildTier,
    currentHp: row.current_hp,
    currentMp: row.current_mp,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function enrichPlayer(player: PlayerStats): FullPlayerStats {
  return {
    ...player,
    stats: allStatsAtLevel(player.level),
    expToNext: expToNextLevel(player.level),
    nextTierThreshold: nextTierThreshold(player.guildTier),
  };
}
