import { getDb } from "../db/index.js";
import { sceneBus } from "./bus.js";
import type { ConfigRow, SceneEvent } from "./types.js";

const DEFAULT_CONFIG: ConfigRow = {
  max_characters: 12,
  npc_enabled: 1,
  npc_interval_ms: 60000,
  sprite_scale: 3,
  ground_y: 0.82,
  show_labels: 1,
  behavior: "sit",
  scene_title: "Guildhall",
  wander_interval_ms: 15000,
  npc_count: 3,
  npc_replace_chance: 30,
  scene_width: 1920,
  scene_height: 1080,
  walk_speed: 0.5,
  gather_duration_ms: 30000,
};

export function getChannelConfig(channel: string): ConfigRow {
  const row = getDb()
    .query("SELECT * FROM channel_config WHERE channel = ?")
    .get(channel) as ConfigRow | null;
  return row || DEFAULT_CONFIG;
}

// Single source of truth for the client-side config shape. Both scene.ts and
// test.ts serialize this — keeps them from drifting when fields are added.
export function clientConfigJson(channel: string, cfg: ConfigRow): string {
  const merged = { ...DEFAULT_CONFIG, ...cfg };
  return JSON.stringify({
    channel,
    apiBase: "",
    spriteScale: merged.sprite_scale,
    groundY: merged.ground_y,
    showLabels: !!merged.show_labels,
    behavior: merged.behavior || "sit",
    sceneTitle: merged.scene_title ?? "Guildhall",
    wanderIntervalMs: merged.wander_interval_ms,
    npcCount: merged.npc_count,
    npcReplaceChance: merged.npc_replace_chance,
    sceneWidth: merged.scene_width,
    sceneHeight: merged.scene_height,
    walkSpeed: merged.walk_speed,
    gatherDurationMs: merged.gather_duration_ms,
  });
}

export function updateChannelConfig(channel: string, updates: Partial<ConfigRow>): ConfigRow {
  const current = getChannelConfig(channel);
  const merged = { ...current, ...updates };

  getDb()
    .query(
      `INSERT OR REPLACE INTO channel_config
       (channel, max_characters, npc_enabled, npc_interval_ms, sprite_scale, ground_y,
        show_labels, behavior, scene_title, wander_interval_ms,
        npc_count, npc_replace_chance, scene_width, scene_height, walk_speed, gather_duration_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      channel,
      merged.max_characters, merged.npc_enabled, merged.npc_interval_ms, merged.sprite_scale,
      merged.ground_y, merged.show_labels, merged.behavior, merged.scene_title,
      merged.wander_interval_ms, merged.npc_count, merged.npc_replace_chance,
      merged.scene_width, merged.scene_height, merged.walk_speed, merged.gather_duration_ms
    );

  sceneBus.emit(channel, { type: "config", channel, config: merged } as SceneEvent);
  return merged;
}
