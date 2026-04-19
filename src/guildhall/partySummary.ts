import { getDb } from "../db/index.js";
import { allStatsAtLevel } from "./stats.js";

// Calibrated to Lufia 2 monster distribution.
// level 1 (raw≈255) → DR 3  (Slime/Moth/Gargoyle range)
// level 99 (raw≈3755) → DR 27 (late-boss range)
const DR_LN_MIN = 5.317;
const DR_LN_MAX = 8.565;

function computeDr(level: number): number {
  const s = allStatsAtLevel(level);
  const raw = s.mhp * 0.4 + s.atk * 1.5 + s.def * 1.0 + s.agi * 0.5;
  return Math.max(1, Math.min(30, Math.round(1 + (Math.log(raw) - DR_LN_MIN) / (DR_LN_MAX - DR_LN_MIN) * 29)));
}

// Each additional party member lets the group tackle harder content.
// Bonus capped at +4 (large raid parties don't need infinite scaling).
function partyDrBonus(playerCount: number): number {
  if (playerCount <= 1) return 0;
  if (playerCount <= 2) return 1;
  if (playerCount <= 4) return 2;
  if (playerCount <= 7) return 3;
  return 4;
}

function median(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return 1;
  if (n % 2 === 1) return sorted[Math.floor(n / 2)];
  return Math.round((sorted[n / 2 - 1] + sorted[n / 2]) / 2);
}

export interface RecentEncounter {
  monsterName: string;
  monsterDr: number;
  partySize: number;
  medianLevel: number;
  suggestedDr: number;
  victory: boolean;
  createdAt: string;
}

export interface PartySummary {
  playerCount: number;
  levels: number[];
  minLevel: number;
  maxLevel: number;
  medianLevel: number;
  suggestedDr: number;
  recentEncounters: RecentEncounter[];
}

export function getPartySummary(channel: string): PartySummary {
  const db = getDb();

  const rows = db
    .query(
      `SELECT ps.level
       FROM scene_characters sc
       JOIN player_stats ps ON ps.did = sc.did
       WHERE sc.channel = ? AND sc.did IS NOT NULL`
    )
    .all(channel) as { level: number }[];

  const levels = rows.map((r) => r.level).sort((a, b) => a - b);
  const playerCount = levels.length;
  const minLevel = levels[0] ?? 1;
  const maxLevel = levels[levels.length - 1] ?? 1;
  const medianLevel = median(levels.length > 0 ? levels : [1]);
  const suggestedDr = Math.min(30, computeDr(medianLevel) + partyDrBonus(playerCount));

  const historyRows = db
    .query(
      `SELECT monster_name, monster_dr, party_size, median_level, suggested_dr, victory, created_at
       FROM encounter_history
       WHERE channel = ?
       ORDER BY created_at DESC
       LIMIT 10`
    )
    .all(channel) as {
      monster_name: string;
      monster_dr: number;
      party_size: number;
      median_level: number;
      suggested_dr: number;
      victory: number;
      created_at: string;
    }[];

  const recentEncounters: RecentEncounter[] = historyRows.map((r) => ({
    monsterName: r.monster_name,
    monsterDr: r.monster_dr,
    partySize: r.party_size,
    medianLevel: r.median_level,
    suggestedDr: r.suggested_dr,
    victory: r.victory === 1,
    createdAt: r.created_at,
  }));

  return {
    playerCount,
    levels,
    minLevel,
    maxLevel,
    medianLevel,
    suggestedDr,
    recentEncounters,
  };
}
