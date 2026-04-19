// PDS sync - read/write guildhall stats to player's AT Protocol PDS
// Uses a top-level "guildhall" key in actor.rpg.stats (confirmed OK by rpg.actor dev)

import { getAtprotoOAuthClient } from "../auth/atproto-client.js";
import type { FullPlayerStats } from "./player.js";
import type { GuildTier } from "./stats.js";

const COLLECTION = "actor.rpg.stats";
const RKEY = "self";

// --- Guildhall block stored on PDS ---

interface GuildhallBlock {
  level: number;
  exp: number;
  gold: number;
  guildExp: number;
  guildTier: string;
  currentHp: number;
  currentMp: number;
  // Derived combat stats (written for portability - other platforms don't need our curves)
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  mat: number;
  mdf: number;
  agi: number;
  luk: number;
}

interface StatsRecord {
  $type?: string;
  guildhall?: GuildhallBlock;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown; // preserve dnd, rmmz, custom, etc.
}

// --- Convert local stats to PDS format ---

function playerToGuildhallBlock(player: FullPlayerStats): GuildhallBlock {
  return {
    level: player.level,
    exp: player.exp,
    gold: player.gold,
    guildExp: player.guildExp,
    guildTier: player.guildTier,
    currentHp: player.currentHp,
    currentMp: player.currentMp,
    maxHp: player.stats.mhp,
    maxMp: player.stats.mmp,
    atk: player.stats.atk,
    def: player.stats.def,
    mat: player.stats.mat,
    mdf: player.stats.mdf,
    agi: player.stats.agi,
    luk: player.stats.luk,
  };
}

export interface PdsPlayerData {
  level: number;
  exp: number;
  gold: number;
  guildExp: number;
  guildTier: GuildTier;
  currentHp: number;
  currentMp: number;
}

function guildhallBlockToPlayer(block: GuildhallBlock): PdsPlayerData {
  return {
    level: block.level ?? 1,
    exp: block.exp ?? 0,
    gold: block.gold ?? 0,
    guildExp: block.guildExp ?? 0,
    guildTier: (block.guildTier ?? "G") as GuildTier,
    currentHp: block.currentHp ?? 450,
    currentMp: block.currentMp ?? 80,
  };
}

// --- PDS read/write ---

async function getSession(did: string) {
  const client = await getAtprotoOAuthClient();
  return client.restore(did);
}

export async function readStatsFromPds(did: string): Promise<{
  record: StatsRecord | null;
  cid: string | null;
  guildhall: PdsPlayerData | null;
}> {
  const session = await getSession(did);

  const params = new URLSearchParams({
    repo: did,
    collection: COLLECTION,
    rkey: RKEY,
  });

  const res = await session.fetchHandler(
    `/xrpc/com.atproto.repo.getRecord?${params}`,
  );

  if (!res.ok) {
    if (res.status === 400) {
      // Record doesn't exist yet
      return { record: null, cid: null, guildhall: null };
    }
    const body = await res.text();
    throw new Error(`PDS getRecord failed (${res.status}): ${body}`);
  }

  const data = (await res.json()) as { value: StatsRecord; cid: string };
  const guildhall = data.value.guildhall
    ? guildhallBlockToPlayer(data.value.guildhall)
    : null;

  return {
    record: data.value,
    cid: data.cid,
    guildhall,
  };
}

export async function writeStatsToPds(
  did: string,
  player: FullPlayerStats,
): Promise<void> {
  const session = await getSession(did);

  // 1. Fetch existing record to preserve other systems' data
  const { record: existing, cid } = await readStatsFromPds(did);

  // 2. Build merged record - only touch the guildhall key
  const now = new Date().toISOString();
  const record: StatsRecord = existing
    ? { ...existing, updatedAt: now }
    : { $type: COLLECTION, createdAt: now, updatedAt: now };

  record.guildhall = playerToGuildhallBlock(player);

  // 3. Write back
  const body: Record<string, unknown> = {
    repo: did,
    collection: COLLECTION,
    rkey: RKEY,
    record,
  };
  // Optimistic concurrency - only set if we had an existing record
  if (cid) body.swapRecord = cid;

  const res = await session.fetchHandler("/xrpc/com.atproto.repo.putRecord", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`PDS putRecord failed (${res.status}): ${errBody}`);
  }

  console.log(`[pds-sync] wrote guildhall stats for ${did}`);
}
