import { getDb } from "../db/index.js";
import type { LibraryItem } from "./types.js";

// --- Defaults -----------------------------------------------------------------
// Seeded lazily on first getLibrary() call for a channel.

const DEFAULT_LIBRARY: Omit<LibraryItem, "id" | "channel">[] = [
  { key: "campfire", name: "Campfire", sprite_key: "builtin:campfire", is_seat: 0, radius: 0.05, sit_direction: null, default_scale: 1.0, sort_order: 0,  is_builtin: 1, seats_json: null },
  { key: "stool",   name: "Stool",    sprite_key: "builtin:stool",    is_seat: 1, radius: 0.03, sit_direction: null, default_scale: 1.0, sort_order: 10, is_builtin: 1, seats_json: '[{"dx":0,"dy":0,"dir":null}]' },
];

// --- Reads --------------------------------------------------------------------

export function getLibrary(channel: string): LibraryItem[] {
  const db = getDb();
  const existing = db
    .query("SELECT * FROM furniture_library WHERE channel = ? ORDER BY sort_order, id")
    .all(channel) as LibraryItem[];

  if (existing.length > 0) return existing;

  // Lazy seed - first access for this channel
  const stmt = db.prepare(
    `INSERT INTO furniture_library (channel, key, name, sprite_key, is_seat, radius, sit_direction, default_scale, sort_order, is_builtin, seats_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const item of DEFAULT_LIBRARY) {
    stmt.run(channel, item.key, item.name, item.sprite_key, item.is_seat, item.radius, item.sit_direction, item.default_scale, item.sort_order, item.is_builtin, item.seats_json ?? null);
  }

  return db
    .query("SELECT * FROM furniture_library WHERE channel = ? ORDER BY sort_order, id")
    .all(channel) as LibraryItem[];
}

// --- Writes -------------------------------------------------------------------

export function addLibraryItem(
  channel: string,
  data: Pick<LibraryItem, "name" | "sprite_key" | "is_seat" | "radius" | "sit_direction" | "default_scale" | "seats_json">
): LibraryItem {
  getLibrary(channel); // ensure seeded
  const db = getDb();

  // Generate a unique key from the name
  const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const key = `${slug}_${Date.now()}`;

  const maxRow = db
    .query("SELECT MAX(sort_order) as m FROM furniture_library WHERE channel = ?")
    .get(channel) as { m: number | null };
  const sortOrder = (maxRow?.m ?? 0) + 10;

  const result = db
    .query(
      `INSERT INTO furniture_library (channel, key, name, sprite_key, is_seat, radius, sit_direction, default_scale, sort_order, is_builtin, seats_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .run(channel, key, data.name, data.sprite_key, data.is_seat ?? 0, data.radius ?? 0.05, data.sit_direction ?? null, data.default_scale ?? 1.0, sortOrder, data.seats_json ?? null);

  return db
    .query("SELECT * FROM furniture_library WHERE id = ?")
    .get(result.lastInsertRowid) as LibraryItem;
}

export function updateLibraryItem(
  channel: string,
  id: number,
  updates: Partial<Pick<LibraryItem, "name" | "sprite_key" | "is_seat" | "radius" | "sit_direction" | "default_scale" | "seats_json">>
): LibraryItem | null {
  const fields: string[] = [];
  const values: any[] = [];

  if (updates.name != null)          { fields.push("name = ?");          values.push(String(updates.name).slice(0, 50)); }
  if (updates.sprite_key != null)    { fields.push("sprite_key = ?");    values.push(updates.sprite_key); }
  if (updates.is_seat != null)       { fields.push("is_seat = ?");       values.push(updates.is_seat ? 1 : 0); }
  if (updates.radius != null)        { fields.push("radius = ?");        values.push(Math.max(0.01, Math.min(0.3, Number(updates.radius)))); }
  if ("sit_direction" in updates)    { fields.push("sit_direction = ?"); values.push(updates.sit_direction ?? null); }
  if (updates.default_scale != null) { fields.push("default_scale = ?"); values.push(Math.max(0.3, Math.min(3, Number(updates.default_scale)))); }
  if ("seats_json" in updates)       { fields.push("seats_json = ?");    values.push(updates.seats_json ?? null); }

  if (fields.length === 0) return getDb()
    .query("SELECT * FROM furniture_library WHERE id = ? AND channel = ?")
    .get(id, channel) as LibraryItem | null;

  values.push(id, channel);
  getDb()
    .query(`UPDATE furniture_library SET ${fields.join(", ")} WHERE id = ? AND channel = ?`)
    .run(...values);

  return getDb()
    .query("SELECT * FROM furniture_library WHERE id = ? AND channel = ?")
    .get(id, channel) as LibraryItem | null;
}

export function deleteLibraryItem(channel: string, id: number): boolean {
  const item = getDb()
    .query("SELECT is_builtin FROM furniture_library WHERE id = ? AND channel = ?")
    .get(id, channel) as { is_builtin: number } | null;

  if (!item || item.is_builtin) return false;

  getDb()
    .query("DELETE FROM furniture_library WHERE id = ? AND channel = ?")
    .run(id, channel);
  return true;
}

export function resetLibraryItem(channel: string, id: number): LibraryItem | null {
  const item = getDb()
    .query("SELECT * FROM furniture_library WHERE id = ? AND channel = ?")
    .get(id, channel) as LibraryItem | null;

  if (!item || !item.is_builtin) return null;

  const def = DEFAULT_LIBRARY.find((d) => d.key === item.key);
  if (!def) return null;

  getDb()
    .query(
      `UPDATE furniture_library
       SET name = ?, sprite_key = ?, is_seat = ?, radius = ?, sit_direction = ?, default_scale = ?, seats_json = ?
       WHERE id = ? AND channel = ?`
    )
    .run(def.name, def.sprite_key, def.is_seat, def.radius, def.sit_direction, def.default_scale, def.seats_json ?? null, id, channel);

  return getDb()
    .query("SELECT * FROM furniture_library WHERE id = ? AND channel = ?")
    .get(id, channel) as LibraryItem;
}

export function reorderLibrary(channel: string, orderedIds: number[]): LibraryItem[] {
  getLibrary(channel);
  const db = getDb();
  for (let i = 0; i < orderedIds.length; i++) {
    db.query("UPDATE furniture_library SET sort_order = ? WHERE id = ? AND channel = ?")
      .run(i * 10, orderedIds[i], channel);
  }
  return db
    .query("SELECT * FROM furniture_library WHERE channel = ? ORDER BY sort_order, id")
    .all(channel) as LibraryItem[];
}
