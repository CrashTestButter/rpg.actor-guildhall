// Guildhall scene configuration and constants

var CFG = window.GUILDHALL_CONFIG || {
  channel: "test",
  apiBase: "",
  spriteScale: 3,
  groundY: 0.82,
  showLabels: true,
  behavior: "sit",
  wanderIntervalMs: 15000,
  npcCount: 3,
  npcReplaceChance: 30,
  sceneWidth: 1920,
  sceneHeight: 1080,
  walkSpeed: 0.5,
};

// Apply live config update from SSE
export function applyConfig(newCfg) {
  if (newCfg.show_labels != null) CFG.showLabels = !!newCfg.show_labels;
  if (newCfg.behavior != null) CFG.behavior = newCfg.behavior;
  if ("scene_title" in newCfg) CFG.sceneTitle = newCfg.scene_title || "";
  if (newCfg.wander_interval_ms != null) CFG.wanderIntervalMs = newCfg.wander_interval_ms;
  if (newCfg.npc_count != null) CFG.npcCount = newCfg.npc_count;
  if (newCfg.npc_replace_chance != null) CFG.npcReplaceChance = newCfg.npc_replace_chance;
  if (newCfg.walk_speed != null) CFG.walkSpeed = newCfg.walk_speed;
  if (newCfg.sprite_scale != null) {
    CFG.spriteScale = newCfg.sprite_scale;
    SCALE = CFG.spriteScale;
    DRAW_W = FRAME_W * SCALE;
    DRAW_H = FRAME_H * SCALE;
  }
}

// Canvas dimensions - from config, set at load time
export var W = CFG.sceneWidth || 1920;
export var H = CFG.sceneHeight || 1080;

// Sprite constants (rpg.actor standard: 144x192 PNG, 3 cols x 4 rows, 48x48 frames)
export var FRAME_W = 48;
export var FRAME_H = 48;
export var SPRITE_COLS = 3;

// Row indices: 0=down, 1=left, 2=right, 3=up
export var DIR_DOWN = 0;
export var DIR_LEFT = 1;
export var DIR_RIGHT = 2;
export var DIR_UP = 3;

export var SCALE = CFG.spriteScale;
export var DRAW_W = FRAME_W * SCALE;
export var DRAW_H = FRAME_H * SCALE;
export var GROUND_Y = Math.floor(H * CFG.groundY);

export { CFG };
