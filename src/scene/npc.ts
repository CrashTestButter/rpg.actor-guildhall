import {
  type ResolvedCharacter,
  loadNpcPool,
} from "../character/resolver.js";
import { emitNpc, getChannelConfig } from "./manager.js";
import { getDb } from "../db/index.js";
import { config } from "../config.js";

let npcPool: ResolvedCharacter[] = [];
const channelTimers = new Map<string, ReturnType<typeof setInterval>>();

export async function initNpcPool() {
  npcPool = await loadNpcPool(20);
}

// Refresh NPC pool every 6 hours so long-running servers pick up new registry entries
setInterval(() => initNpcPool(), 6 * 60 * 60 * 1000);

function getBlacklistedDids(channel: string): Set<string> {
  const rows = getDb()
    .query("SELECT did FROM npc_blacklist WHERE channel = ?")
    .all(channel) as { did: string }[];
  return new Set(rows.map((r) => r.did));
}

function randomNpc(channel: string): ResolvedCharacter | null {
  if (npcPool.length === 0) return null;
  const blacklist = getBlacklistedDids(channel);
  const available = blacklist.size > 0
    ? npcPool.filter((n) => !blacklist.has(n.did))
    : npcPool;
  if (available.length === 0) return null;
  return available[Math.floor(Math.random() * available.length)];
}

// --- Blacklist CRUD (called from routes) -------------------------------------

export function getNpcBlacklist(channel: string): { did: string; handle: string; added_at: string }[] {
  return getDb()
    .query("SELECT did, handle, added_at FROM npc_blacklist WHERE channel = ? ORDER BY added_at DESC")
    .all(channel) as { did: string; handle: string; added_at: string }[];
}

export function addNpcBlacklist(channel: string, did: string, handle: string): void {
  getDb()
    .query("INSERT OR REPLACE INTO npc_blacklist (channel, did, handle) VALUES (?, ?, ?)")
    .run(channel, did, handle);
}

export function removeNpcBlacklist(channel: string, did: string): void {
  getDb()
    .query("DELETE FROM npc_blacklist WHERE channel = ? AND did = ?")
    .run(channel, did);
}

export function startNpcTicker(channel: string) {
  if (channelTimers.has(channel)) return;

  const cfg = getChannelConfig(channel);
  if (!cfg.npc_enabled) return;

  const timer = setInterval(() => {
    const npc = randomNpc(channel);
    if (npc) {
      emitNpc(channel, npc);
    }
  }, cfg.npc_interval_ms);

  channelTimers.set(channel, timer);
  console.log(
    `[npc] ticker started for #${channel} (every ${cfg.npc_interval_ms}ms)`
  );
}

export function restartNpcTicker(channel: string) {
  const existing = channelTimers.get(channel);
  if (existing) {
    clearInterval(existing);
    channelTimers.delete(channel);
  }
  startNpcTicker(channel);
}

export function stopNpcTickers() {
  for (const [channel, timer] of channelTimers) {
    clearInterval(timer);
  }
  channelTimers.clear();
}
