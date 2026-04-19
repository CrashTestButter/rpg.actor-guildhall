import { mkdirSync } from "fs";
import { Hono } from "hono";
import { getDb } from "../db/index.js";
import { streamSSE } from "hono/streaming";
import { serveStatic } from "hono/bun";
import { sceneTemplate } from "./templates/scene.js";
import { adminTemplate } from "./templates/admin.js";
import { testTemplate } from "./templates/test.js";
import { encounterTemplate } from "./templates/encounter.js";
import { landingTemplate } from "./templates/landing.js";
import {
  getSceneCharacters,
  joinScene,
  leaveScene,
  emitNpc,
  getChannelConfig,
  updateChannelConfig,
  updateSceneCharacterStats,
  getFurniture,
  addFurniture,
  updateFurniture,
  deleteFurniture,
  getLayers,
  addLayer,
  updateLayer,
  deleteLayer,
  reorderLayers,
  getLibrary,
  addLibraryItem,
  updateLibraryItem,
  deleteLibraryItem,
  resetLibraryItem,
  reorderLibrary,
  sceneBus,
  type SceneEvent,
} from "../scene/manager.js";
import { restartNpcTicker, startNpcTicker, getNpcBlacklist, addNpcBlacklist, removeNpcBlacklist } from "../scene/npc.js";
import { resolveCharacter, loadNpcPool } from "../character/resolver.js";
import { getSessionToken } from "../auth/cookie.js";
import { getAuthSession } from "../auth/session.js";
import {
  fetchMonster,
  fetchEncounterMonsters,
  buildEncounterParty,
  buildEncounterPartyFromParticipants,
  calculateMonsterRewards,
  calculateEncounterRewards,
  awardEncounterRewards,
  setPendingEncounter,
  takePendingEncounter,
  type EncounterMonster,
} from "../guildhall/encounter.js";
import { startGather, cancelGather, getGather } from "../guildhall/gather.js";
import { emitEncounterPreview, emitEncounterCancelled, emitNpcDismiss } from "../scene/manager.js";
import { getPartySummary } from "../guildhall/partySummary.js";

export const apiRoutes = new Hono();

// Twitch-style channel names: lowercase alphanumeric + underscore, 1–50 chars.
// Validated before any template render or file-system operation.
const CHANNEL_RE = /^[a-z0-9_]{1,50}$/;
function validateChannel(c: any, channel: string): Response | null {
  if (!CHANNEL_RE.test(channel)) return c.text("Invalid channel name", 400);
  return null;
}

function clamp(val: unknown, min: number, max: number): number | undefined {
  const n = Number(val);
  return isNaN(n) ? undefined : Math.max(min, Math.min(max, n));
}

function sanitizeSeatsJson(val: unknown): string | null {
  if (val == null) return null;
  const s = String(val);
  return s.length <= 4096 ? s : null;
}

// --- Auth helpers ---

function getChannelOwner(c: any): string | null {
  const token = getSessionToken(c);
  if (!token) return null;
  return getAuthSession(token)?.twitch_login || null;
}

// For page routes - redirects to auth on failure. "demo" always open for viewing.
function requireChannelOwner(c: any, channel: string): Response | null {
  if (channel === "demo") return null;
  const login = getChannelOwner(c);
  if (!login) return c.redirect(`/auth?redirect=${encodeURIComponent(`/admin/${channel}`)}`);
  if (login.toLowerCase() !== channel) return c.text("Forbidden - you are not the owner of this channel", 403);
  return null;
}

// For API endpoints - returns JSON errors instead of a redirect.
// "demo" channel requires auth but not ownership, so any logged-in user can modify it.
function requireChannelApi(c: any, channel: string): Response | null {
  const login = getChannelOwner(c);
  if (!login) return c.json({ error: "Unauthorized" }, 401);
  if (channel === "demo") return null; // any authenticated user can modify demo
  if (login.toLowerCase() !== channel) return c.json({ error: "Forbidden" }, 403);
  return null;
}

// --- Scene state ---

apiRoutes.get("/scene/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const invalid = validateChannel(c, channel);
  if (invalid) return invalid;
  return c.json({ channel, characters: getSceneCharacters(channel), config: getChannelConfig(channel) });
});

apiRoutes.get("/scene/:channel/stream", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const invalid = validateChannel(c, channel);
  if (invalid) return invalid;

  return streamSSE(c, async (stream) => {
    await stream.writeSSE({
      event: "sync",
      data: JSON.stringify({
        type: "sync",
        characters: getSceneCharacters(channel),
        furniture: getFurniture(channel),
        layers: getLayers(channel),
      }),
    });

    const onEvent = (event: SceneEvent) => {
      stream.writeSSE({ event: event.type, data: JSON.stringify(event) });
    };

    sceneBus.on(channel, onEvent);
    const keepAlive = setInterval(() => stream.writeSSE({ event: "ping", data: "" }), 30_000);

    try {
      await new Promise((_, reject) => stream.onAbort(() => reject(new Error("aborted"))));
    } catch {
      // Client disconnected
    } finally {
      sceneBus.off(channel, onEvent);
      clearInterval(keepAlive);
    }
  });
});

// --- Test endpoints (owner auth via middleware) ---

apiRoutes.use("/test/:channel/*", async (c, next) => {
  const denied = requireChannelApi(c, c.req.param("channel").toLowerCase());
  if (denied) return denied;
  await next();
});

apiRoutes.post("/test/:channel/join", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const body = await c.req.json().catch(() => ({}));
  const name = body.name || "TestHero";
  const handle = body.handle || `${name.toLowerCase()}.test`;

  const char = joinScene(channel, `test_${handle.toLowerCase()}`, {
    did: body.did || `did:test:${name.toLowerCase()}`,
    handle,
    displayName: name,
    spriteUrl: body.spriteUrl || "https://rpg.actor/api/sprite/normalized?did=did:plc:nt4jmynoqhlehdwolkbpscpp",
    spriteMeta: { rows: 4, columns: 3, frames: 12 },
  });
  return c.json({ ok: !!char, character: char });
});

apiRoutes.post("/test/:channel/npc", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  startNpcTicker(channel);

  const pool = await loadNpcPool(20);
  if (pool.length === 0) return c.json({ ok: false, error: "No NPCs with sprites found" });

  const npc = pool[Math.floor(Math.random() * pool.length)];
  emitNpc(channel, npc);
  return c.json({ ok: true, npc: npc.displayName || npc.handle });
});

apiRoutes.post("/test/:channel/remove", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const body = await c.req.json().catch(() => ({}));
  if (!body.twitchUser) return c.json({ error: "twitchUser required" }, 400);

  return c.json({ ok: leaveScene(channel, body.twitchUser) });
});

apiRoutes.post("/test/:channel/clear", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const chars = getSceneCharacters(channel);
  for (const ch of chars) leaveScene(channel, ch.twitchUser);
  return c.json({ ok: true, removed: chars.length });
});

apiRoutes.post("/test/:channel/npc/clear", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  sceneBus.emit(channel, { type: "npc_clear", channel } as SceneEvent);
  return c.json({ ok: true });
});

apiRoutes.post("/test/:channel/encounter", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const body = await c.req.json().catch(() => ({}));
  const apiBase = body.apiBase || "https://monster-database.todi.wtf";
  const count = Math.min(4, Math.max(1, parseInt(body.count) || 1));
  const monsterIds: string[] | undefined = Array.isArray(body.monsterIds) ? body.monsterIds.map(String) : undefined;
  const minDr = body.minDr ? parseInt(body.minDr) : undefined;
  const maxDr = body.maxDr ? parseInt(body.maxDr) : undefined;

  try {
    const fetched = await fetchEncounterMonsters(apiBase, { count, monsterIds, minDr, maxDr });
    if (fetched.length === 0) return c.json({ ok: false, error: "No monsters found" }, 404);
    const monsters: EncounterMonster[] = fetched.map((m) => ({ ...m, _apiBase: apiBase }));

    const cfg = getChannelConfig(channel);
    const gatherMs = cfg.gather_duration_ms ?? 30000;
    const gatherEndsAt = Date.now() + gatherMs;

    startGather(channel, monsters[0], apiBase, gatherMs, async (participants) => {
      try {
        if (participants.size === 0) {
          emitEncounterCancelled(channel);
          return;
        }
        const party = await buildEncounterPartyFromParticipants(channel, participants);
        const summary = getPartySummary(channel);
        const rewards = calculateEncounterRewards(fetched);
        setPendingEncounter(channel, {
          ...rewards,
          monsterName: monsters.map((m) => m.name).join(", "),
          monsterDr: monsters[0].dr,
          monsters: monsters.map((m) => ({ name: m.name, dr: m.dr })),
          partySize: participants.size,
          medianLevel: summary.medianLevel,
          suggestedDr: summary.suggestedDr,
        });
        sceneBus.emit(channel, {
          type: "encounter",
          channel,
          monsters,
          party: party.length > 0 ? party : undefined,
        } as SceneEvent);
      } catch (err: unknown) {
        console.error("[encounter] gather expire error:", err instanceof Error ? err.message : String(err));
        emitEncounterCancelled(channel);
      }
    });

    emitEncounterPreview(channel, monsters[0], gatherMs, gatherEndsAt, monsters);
    return c.json({ ok: true, monsters: monsters.map((m) => m.name), gatherMs, gatherEndsAt });
  } catch (err: unknown) {
    return c.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
});

apiRoutes.post("/test/:channel/gather/cancel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const had = getGather(channel);
  cancelGather(channel);
  if (had) emitEncounterCancelled(channel);
  return c.json({ ok: !!had });
});

apiRoutes.post("/test/:channel/encounter/result", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const body = await c.req.json().catch(() => ({}));
  const pending = takePendingEncounter(channel);

  if (!pending) return c.json({ ok: false, error: "No pending encounter for this channel" }, 400);

  const victory = body.victory ? 1 : 0;
  getDb()
    .query(
      `INSERT INTO encounter_history
         (channel, monster_name, monster_dr, party_size, median_level, suggested_dr, victory, monsters_json, monster_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      channel,
      pending.monsterName,
      pending.monsterDr,
      pending.partySize,
      pending.medianLevel,
      pending.suggestedDr,
      victory,
      JSON.stringify(pending.monsters ?? [{ name: pending.monsterName, dr: pending.monsterDr }]),
      pending.monsters?.length ?? 1
    );

  if (!body.victory) return c.json({ ok: true, victory: false, message: "Defeat - no rewards" });

  const rewards = await awardEncounterRewards(channel, pending);
  sceneBus.emit(channel, { type: "rewards", channel, rewards } as any);
  return c.json({ ok: true, victory: true, rewards });
});

// --- NPC blacklist ---

apiRoutes.get("/npc/:channel/blacklist", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  return c.json(getNpcBlacklist(channel));
});

apiRoutes.post("/npc/:channel/blacklist", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.json().catch(() => ({}));
  if (!body.did || typeof body.did !== "string") return c.json({ error: "did required" }, 400);
  addNpcBlacklist(channel, body.did, String(body.handle || ""));
  const spriteUrl = `https://rpg.actor/api/sprite/normalized?did=${encodeURIComponent(body.did)}`;
  emitNpcDismiss(channel, spriteUrl);
  return c.json({ ok: true });
});

apiRoutes.delete("/npc/:channel/blacklist/:did", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  removeNpcBlacklist(channel, c.req.param("did"));
  return c.json({ ok: true });
});

// --- Party summary ---

apiRoutes.get("/party-summary/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  return c.json(getPartySummary(channel));
});

// --- Character lookup ---

apiRoutes.get("/character/:handle", async (c) => {
  const handle = c.req.param("handle");
  const character = await resolveCharacter(handle);
  if (!character) return c.json({ error: "Character not found" }, 404);
  return c.json(character);
});

// --- Channel config ---

apiRoutes.get("/config/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  return c.json(getChannelConfig(channel));
});

apiRoutes.put("/config/:channel", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.json().catch(() => ({}));
  const updates: Record<string, any> = {};

  const maxChars = clamp(body.max_characters, 1, 20);
  if (maxChars != null) updates.max_characters = maxChars;
  if (body.npc_enabled != null) updates.npc_enabled = body.npc_enabled ? 1 : 0;
  const npcInterval = clamp(body.npc_interval_ms, 5000, Infinity);
  if (npcInterval != null) updates.npc_interval_ms = npcInterval;
  const spriteScale = clamp(body.sprite_scale, 1, 6);
  if (spriteScale != null) updates.sprite_scale = spriteScale;
  const groundY = clamp(body.ground_y, 0.1, 1.0);
  if (groundY != null) updates.ground_y = groundY;
  if (body.show_labels != null) updates.show_labels = body.show_labels ? 1 : 0;
  if (body.behavior != null && ["sit", "wander", "mingle"].includes(body.behavior)) updates.behavior = body.behavior;
  if (body.scene_title != null) updates.scene_title = String(body.scene_title).slice(0, 50);
  const wanderInterval = clamp(body.wander_interval_ms, 3000, Infinity);
  if (wanderInterval != null) updates.wander_interval_ms = wanderInterval;
  const npcCount = clamp(body.npc_count, 0, 20);
  if (npcCount != null) updates.npc_count = npcCount;
  const npcReplace = clamp(body.npc_replace_chance, 0, 100);
  if (npcReplace != null) updates.npc_replace_chance = npcReplace;
  const sceneW = clamp(body.scene_width, 640, 3840);
  if (sceneW != null) updates.scene_width = sceneW;
  const sceneH = clamp(body.scene_height, 360, 2160);
  if (sceneH != null) updates.scene_height = sceneH;
  const walkSpeed = clamp(body.walk_speed, 0.1, 8);
  if (walkSpeed != null) updates.walk_speed = walkSpeed;
  const gatherMs = clamp(body.gather_duration_ms, 5000, 120000);
  if (gatherMs != null) updates.gather_duration_ms = gatherMs;

  const cfg = updateChannelConfig(channel, updates);
  if (body.npc_enabled != null || body.npc_interval_ms != null) restartNpcTicker(channel);
  return c.json({ ok: true, config: cfg });
});

// --- Furniture ---

apiRoutes.get("/furniture/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  return c.json(getFurniture(channel));
});

apiRoutes.post("/furniture/:channel", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.json().catch(() => ({}));
  if (!body.sprite_key) return c.json({ error: "sprite_key required" }, 400);

  const item = addFurniture(channel, {
    sprite_key: body.sprite_key,
    x: Number(body.x) || 0.5,
    y: Number(body.y) || 0.5,
    scale: Math.max(0.3, Math.min(3, Number(body.scale) || 1)),
    is_seat: body.is_seat ? 1 : 0,
    z_index: Number(body.z_index) || 0,
    layer_id: body.layer_id != null ? Number(body.layer_id) : null,
    radius: Math.max(0.01, Math.min(0.3, Number(body.radius) || 0.05)),
    sit_direction: body.sit_direction != null ? Number(body.sit_direction) : null,
    anim_cols: body.anim_cols != null ? Math.max(1, Math.min(64, Number(body.anim_cols))) : null,
    anim_frame_width: body.anim_frame_width != null ? Math.max(1, Number(body.anim_frame_width)) : null,
    anim_frame_height: body.anim_frame_height != null ? Math.max(1, Number(body.anim_frame_height)) : null,
    anim_speed: body.anim_speed != null ? Math.max(16, Math.min(5000, Number(body.anim_speed))) : null,
    anim_row: body.anim_row != null ? Math.max(0, Number(body.anim_row)) : null,
    seats_json: sanitizeSeatsJson(body.seats_json),
  });
  return c.json({ ok: true, item });
});

apiRoutes.put("/furniture/:channel/:id", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const updates: Record<string, any> = {};

  if (body.x != null) updates.x = Number(body.x);
  if (body.y != null) updates.y = Number(body.y);
  if (body.scale != null) updates.scale = Math.max(0.3, Math.min(3, Number(body.scale)));
  if (body.is_seat != null) updates.is_seat = body.is_seat ? 1 : 0;
  if (body.z_index != null) updates.z_index = Number(body.z_index);
  if (body.layer_id != null) updates.layer_id = Number(body.layer_id);
  if (body.radius != null) updates.radius = Math.max(0.01, Math.min(0.3, Number(body.radius)));
  if ("sit_direction" in body) updates.sit_direction = body.sit_direction != null ? Number(body.sit_direction) : null;
  if ("anim_cols" in body) updates.anim_cols = body.anim_cols != null ? Math.max(1, Math.min(64, Number(body.anim_cols))) : null;
  if ("anim_frame_width" in body) updates.anim_frame_width = body.anim_frame_width != null ? Math.max(1, Number(body.anim_frame_width)) : null;
  if ("anim_frame_height" in body) updates.anim_frame_height = body.anim_frame_height != null ? Math.max(1, Number(body.anim_frame_height)) : null;
  if ("anim_speed" in body) updates.anim_speed = body.anim_speed != null ? Math.max(16, Math.min(5000, Number(body.anim_speed))) : null;
  if ("anim_row" in body) updates.anim_row = body.anim_row != null ? Math.max(0, Number(body.anim_row)) : null;
  if ("seats_json" in body) updates.seats_json = sanitizeSeatsJson(body.seats_json);

  return c.json({ ok: true, item: updateFurniture(channel, id, updates) });
});

apiRoutes.delete("/furniture/:channel/:id", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  deleteFurniture(channel, Number(c.req.param("id")));
  return c.json({ ok: true });
});

apiRoutes.post("/furniture/:channel/upload", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.parseBody();
  const file = body.file;
  if (!file || typeof file === "string") return c.json({ error: "file required" }, 400);

  if (file.size > 512 * 1024) return c.json({ error: "Max 512KB" }, 400);

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isPng  = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4E && header[3] === 0x47;
  const isJpeg = header[0] === 0xFF && header[1] === 0xD8 && header[2] === 0xFF;
  const isGif  = header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x38;
  const isWebp = header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46
              && header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50;
  if (!isPng && !isJpeg && !isGif && !isWebp) return c.json({ error: "Only PNG, JPEG, GIF, WEBP allowed" }, 400);

  const ext = isPng ? "png" : isJpeg ? "jpg" : isGif ? "gif" : "webp";
  const filename = `${Date.now()}.${ext}`;
  const dir = `/app/data/uploads/${channel}`;
  mkdirSync(dir, { recursive: true });
  await Bun.write(`${dir}/${filename}`, file);

  return c.json({ ok: true, sprite_key: `custom:${filename}`, url: `/uploads/${channel}/${filename}` });
});

// --- Layers ---

apiRoutes.get("/layers/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  return c.json(getLayers(channel));
});

apiRoutes.post("/layers/:channel", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.json().catch(() => ({}));
  if (!body.name) return c.json({ error: "name required" }, 400);
  return c.json({ ok: true, layer: addLayer(channel, String(body.name).slice(0, 40)) });
});

apiRoutes.put("/layers/:channel/:id", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const layer = updateLayer(channel, id, { name: body.name });
  return c.json({ ok: !!layer, layer });
});

apiRoutes.delete("/layers/:channel/:id", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  return c.json({ ok: deleteLayer(channel, Number(c.req.param("id"))) });
});

apiRoutes.post("/layers/:channel/reorder", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.json().catch(() => ({}));
  if (!Array.isArray(body.ids)) return c.json({ error: "ids array required" }, 400);
  return c.json({ ok: true, layers: reorderLayers(channel, body.ids.map(Number)) });
});

// --- Furniture library ---

apiRoutes.get("/library/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  return c.json(getLibrary(channel));
});

apiRoutes.post("/library/:channel", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.json().catch(() => ({}));
  if (!body.name) return c.json({ error: "name required" }, 400);
  if (!body.sprite_key) return c.json({ error: "sprite_key required" }, 400);

  const item = addLibraryItem(channel, {
    name: String(body.name).slice(0, 50),
    sprite_key: body.sprite_key,
    is_seat: body.is_seat ? 1 : 0,
    radius: Math.max(0.01, Math.min(0.3, Number(body.radius) || 0.05)),
    sit_direction: body.sit_direction != null ? Number(body.sit_direction) : null,
    default_scale: Math.max(0.3, Math.min(3, Number(body.default_scale) || 1.0)),
    seats_json: sanitizeSeatsJson(body.seats_json),
  });
  return c.json({ ok: true, item });
});

apiRoutes.put("/library/:channel/:id", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => ({}));
  const item = updateLibraryItem(channel, id, body);
  if (!item) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true, item });
});

apiRoutes.delete("/library/:channel/:id", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const ok = deleteLibraryItem(channel, Number(c.req.param("id")));
  if (!ok) return c.json({ error: "Not found or built-in items cannot be deleted" }, 400);
  return c.json({ ok: true });
});

apiRoutes.post("/library/:channel/:id/reset", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const item = resetLibraryItem(channel, Number(c.req.param("id")));
  if (!item) return c.json({ error: "Not found or not a built-in item" }, 400);
  return c.json({ ok: true, item });
});

apiRoutes.post("/library/:channel/reorder", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const denied = requireChannelApi(c, channel);
  if (denied) return denied;

  const body = await c.req.json().catch(() => ({}));
  if (!Array.isArray(body.ids)) return c.json({ error: "ids array required" }, 400);
  return c.json({ ok: true, items: reorderLibrary(channel, body.ids.map(Number)) });
});

// --- Page routes ---

export const sceneRoutes = new Hono();

sceneRoutes.get("/scene/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const invalid = validateChannel(c, channel);
  if (invalid) return invalid;
  return c.html(sceneTemplate(channel, getChannelConfig(channel)));
});

sceneRoutes.get("/admin/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const invalid = validateChannel(c, channel);
  if (invalid) return invalid;
  const denied = requireChannelOwner(c, channel);
  if (denied) return denied;
  return c.html(adminTemplate(channel, getChannelConfig(channel)));
});

sceneRoutes.get("/test/:channel", (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const invalid = validateChannel(c, channel);
  if (invalid) return invalid;
  return c.html(testTemplate(channel, getChannelConfig(channel)));
});

sceneRoutes.get("/encounter", (c) => {
  const rawChannel = c.req.query("channel");
  const channel = rawChannel ? rawChannel.toLowerCase() : undefined;
  if (channel) {
    const invalid = validateChannel(c, channel);
    if (invalid) return invalid;
  }
  return c.html(encounterTemplate(c.req.query("api") || "https://monster-database.todi.wtf", channel));
});

sceneRoutes.get("/", (c) => c.html(landingTemplate()));

sceneRoutes.get("/js/*", serveStatic({ root: "./frontend" }));
sceneRoutes.get("/assets/*", serveStatic({ root: "./frontend" }));

sceneRoutes.get("/uploads/:channel/*", async (c) => {
  const channel = c.req.param("channel").toLowerCase();
  const invalid = validateChannel(c, channel);
  if (invalid) return invalid;
  // Strip path components that could escape the upload directory
  const rawPath = c.req.path.replace(`/uploads/${channel}/`, "");
  const path = rawPath.replace(/\.\.(\/|$)/g, "").replace(/^\/+/, "");
  const file = Bun.file(`/app/data/uploads/${channel}/${path}`);
  if (await file.exists()) return new Response(file);
  return c.notFound();
});
