export interface SceneCharacter {
  twitchUser: string;
  handle: string;
  displayName: string | null;
  did: string | null;
  spriteUrl: string | null;
  position: number;
  level: number;
  guildTier: string;
}

export interface FurnitureItem {
  id: number;
  channel: string;
  sprite_key: string;
  x: number;
  y: number;
  scale: number;
  is_seat: number;
  z_index: number;
  layer_id: number | null;
  radius: number;
  sit_direction: number | null;
  anim_cols: number | null;
  anim_frame_width: number | null;
  anim_frame_height: number | null;
  anim_speed: number | null;
  anim_row: number | null;
  seats_json: string | null;
}

export interface SceneLayer {
  id: number;
  channel: string;
  name: string;
  sort_order: number;
  is_special: number;
}

export interface ConfigRow {
  max_characters: number;
  npc_enabled: number;
  npc_interval_ms: number;
  sprite_scale: number;
  ground_y: number;
  show_labels: number;
  behavior: string;
  scene_title: string;
  wander_interval_ms: number;
  npc_count: number;
  npc_replace_chance: number;
  scene_width: number;
  scene_height: number;
  walk_speed: number;
  gather_duration_ms: number;
}

export interface LibraryItem {
  id: number;
  channel: string;
  key: string;
  name: string;
  sprite_key: string;  // "builtin:stool" | "custom:filename.png"
  is_seat: number;
  radius: number;
  sit_direction: number | null;
  default_scale: number;
  sort_order: number;
  is_builtin: number;
  seats_json: string | null;
}

export interface SceneEvent {
  type: "join" | "leave" | "sync" | "npc" | "npc_clear" | "npc_dismiss" | "encounter" | "config" | "furniture" | "chat" | "layer" | "flex" | "encounter_preview" | "fight_join" | "encounter_cancelled";
  channel: string;
  character?: SceneCharacter;
  characters?: SceneCharacter[];
  direction?: "left-to-right" | "right-to-left";
  monster?: any;
  monsters?: any[];
  config?: ConfigRow;
  furniture?: FurnitureItem[];
  layers?: SceneLayer[];
  message?: string;
  twitchUser?: string;
  guildTier?: string;
  level?: number;
  displayName?: string;
  spriteUrl?: string | null;
  gatherMs?: number;
  gatherEndsAt?: number;
  reason?: string;
}
