import { getDb } from "../db/index.js";
import { sceneBus } from "./bus.js";
import type { FurnitureItem, SceneLayer, SceneEvent } from "./types.js";

// --- Layers -------------------------------------------------------------------

function emitLayers(channel: string) {
  sceneBus.emit(channel, { type: "layer", channel, layers: getLayers(channel) } as SceneEvent);
}

export function getLayers(channel: string): SceneLayer[] {
  const db = getDb();
  const existing = db
    .query("SELECT * FROM scene_layers WHERE channel = ? ORDER BY sort_order")
    .all(channel) as SceneLayer[];
  if (existing.length > 0) return existing;

  // Auto-create default layers: Background → Characters → Foreground
  const bgResult = db
    .query("INSERT INTO scene_layers (channel, name, sort_order, is_special) VALUES (?, 'Background', 0, 0)")
    .run(channel);
  db.query("INSERT INTO scene_layers (channel, name, sort_order, is_special) VALUES (?, 'Characters', 10, 1)").run(channel);
  db.query("INSERT INTO scene_layers (channel, name, sort_order, is_special) VALUES (?, 'Foreground', 20, 0)").run(channel);

  // Migrate any existing furniture without a layer to Background
  db.query("UPDATE scene_furniture SET layer_id = ? WHERE channel = ? AND layer_id IS NULL")
    .run(bgResult.lastInsertRowid, channel);

  return db
    .query("SELECT * FROM scene_layers WHERE channel = ? ORDER BY sort_order")
    .all(channel) as SceneLayer[];
}

export function addLayer(channel: string, name: string): SceneLayer {
  getLayers(channel);
  const maxRow = getDb()
    .query("SELECT MAX(sort_order) as m FROM scene_layers WHERE channel = ?")
    .get(channel) as { m: number | null };
  const sortOrder = (maxRow?.m ?? 0) + 10;
  const result = getDb()
    .query("INSERT INTO scene_layers (channel, name, sort_order, is_special) VALUES (?, ?, ?, 0)")
    .run(channel, name, sortOrder);
  const created = getDb()
    .query("SELECT * FROM scene_layers WHERE id = ?")
    .get(result.lastInsertRowid) as SceneLayer;
  emitLayers(channel);
  return created;
}

export function updateLayer(channel: string, id: number, updates: { name?: string }): SceneLayer | null {
  if (updates.name != null) {
    getDb()
      .query("UPDATE scene_layers SET name = ? WHERE id = ? AND channel = ?")
      .run(updates.name, id, channel);
  }
  const updated = getDb()
    .query("SELECT * FROM scene_layers WHERE id = ? AND channel = ?")
    .get(id, channel) as SceneLayer | null;
  emitLayers(channel);
  return updated;
}

export function deleteLayer(channel: string, id: number): boolean {
  const layer = getDb()
    .query("SELECT * FROM scene_layers WHERE id = ? AND channel = ?")
    .get(id, channel) as SceneLayer | null;
  if (!layer || layer.is_special) return false;

  const others = getLayers(channel).filter((l) => !l.is_special && l.id !== id);
  if (others.length > 0) {
    getDb()
      .query("UPDATE scene_furniture SET layer_id = ? WHERE layer_id = ? AND channel = ?")
      .run(others[0].id, id, channel);
  } else {
    getDb()
      .query("UPDATE scene_furniture SET layer_id = NULL WHERE layer_id = ? AND channel = ?")
      .run(id, channel);
  }

  getDb()
    .query("DELETE FROM scene_layers WHERE id = ? AND channel = ? AND is_special = 0")
    .run(id, channel);
  emitLayers(channel);
  emitFurniture(channel);
  return true;
}

export function reorderLayers(channel: string, orderedIds: number[]): SceneLayer[] {
  getLayers(channel);
  const db = getDb();
  for (let i = 0; i < orderedIds.length; i++) {
    db.query("UPDATE scene_layers SET sort_order = ? WHERE id = ? AND channel = ?")
      .run(i * 10, orderedIds[i], channel);
  }
  const layers = db
    .query("SELECT * FROM scene_layers WHERE channel = ? ORDER BY sort_order")
    .all(channel) as SceneLayer[];
  emitLayers(channel);
  return layers;
}

// --- Furniture ----------------------------------------------------------------

function emitFurniture(channel: string) {
  sceneBus.emit(channel, { type: "furniture", channel, furniture: getFurniture(channel) } as SceneEvent);
}

export function getFurniture(channel: string): FurnitureItem[] {
  getLayers(channel); // ensure layers exist + migrate legacy items
  return getDb()
    .query("SELECT * FROM scene_furniture WHERE channel = ? ORDER BY z_index, id")
    .all(channel) as FurnitureItem[];
}

export function addFurniture(
  channel: string,
  item: Omit<FurnitureItem, "id" | "channel">
): FurnitureItem {
  const layers = getLayers(channel);
  const layerId = item.layer_id ?? (layers.find((l) => !l.is_special)?.id ?? null);
  const result = getDb()
    .query(
      `INSERT INTO scene_furniture (channel, sprite_key, x, y, scale, is_seat, z_index, layer_id, radius, sit_direction, anim_cols, anim_frame_width, anim_frame_height, anim_speed, anim_row, seats_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(channel, item.sprite_key, item.x, item.y, item.scale ?? 1, item.is_seat ?? 0, item.z_index ?? 0, layerId, item.radius ?? 0.05, item.sit_direction ?? null, item.anim_cols ?? null, item.anim_frame_width ?? null, item.anim_frame_height ?? null, item.anim_speed ?? null, item.anim_row ?? null, item.seats_json ?? null);

  const created = getDb()
    .query("SELECT * FROM scene_furniture WHERE id = ?")
    .get(result.lastInsertRowid) as FurnitureItem;

  emitFurniture(channel);
  return created;
}

export function updateFurniture(
  channel: string,
  id: number,
  updates: Partial<Omit<FurnitureItem, "id" | "channel">>
): FurnitureItem | null {
  const fields: string[] = [];
  const values: any[] = [];

  for (const [key, value] of Object.entries(updates)) {
    fields.push(`${key} = ?`);
    values.push(value);
  }
  if (fields.length === 0) return null;

  values.push(id, channel);
  getDb()
    .query(`UPDATE scene_furniture SET ${fields.join(", ")} WHERE id = ? AND channel = ?`)
    .run(...values);

  const updated = getDb()
    .query("SELECT * FROM scene_furniture WHERE id = ? AND channel = ?")
    .get(id, channel) as FurnitureItem | null;

  emitFurniture(channel);
  return updated;
}

export function deleteFurniture(channel: string, id: number): boolean {
  const result = getDb()
    .query("DELETE FROM scene_furniture WHERE id = ? AND channel = ?")
    .run(id, channel);
  emitFurniture(channel);
  return result.changes > 0;
}
