import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { config } from "./config.js";
import { getDb } from "./db/index.js";
import { startBot, joinBotChannel, stopBot } from "./bot/chat.js";
import { apiRoutes, sceneRoutes } from "./api/routes.js";
import { authRoutes } from "./auth/routes.js";
import { initNpcPool, startNpcTicker, stopNpcTickers } from "./scene/npc.js";
import { cleanupExpiredAuthSessions } from "./auth/session.js";
import { cleanupExpiredStates } from "./auth/atproto-client.js";
import { getRegisteredChannels } from "./auth/channels.js";

// Initialize database
getDb();
console.log(`[db] initialized at ${config.databasePath}`);

const app = new Hono();

// Request logging (skip SSE streams and static assets to avoid noise)
app.use("*", async (c, next) => {
  const start = Date.now();
  await next();
  const path = c.req.path;
  if (!path.startsWith("/js/") && !path.startsWith("/assets/") && !path.endsWith("/stream")) {
    console.log(`[http] ${c.req.method} ${path} → ${c.res.status} (${Date.now() - start}ms)`);
  }
});

// Mount routes - auth before sceneRoutes to avoid catch-all conflicts
app.route("/api", apiRoutes);
app.route("/auth", authRoutes);
app.route("/", sceneRoutes);

// Init NPC pool then start bot and join registered channels
(async () => {
  await initNpcPool();

  const channels = getRegisteredChannels();

  // NPC tickers run independently of Twitch — start them immediately.
  for (const channel of channels) {
    startNpcTicker(channel);
  }

  // Bot connect is async; joining channels before it finishes fails with
  // "Not connected to server" and leaves the bot silent for that channel.
  startBot()
    .then(() => {
      for (const channel of channels) joinBotChannel(channel);
      if (channels.length > 0) {
        console.log(`[startup] rejoined ${channels.length} registered channel(s)`);
      }
    })
    .catch((err: unknown) =>
      console.error("[bot] start failed:", err instanceof Error ? err.message : String(err))
    );
})();

// Periodic cleanup of expired auth sessions, OAuth states, and stale character cache (every 30 minutes)
const cleanupInterval = setInterval(() => {
  cleanupExpiredAuthSessions();
  cleanupExpiredStates();
  getDb().exec(`DELETE FROM character_cache WHERE cached_at < datetime('now', '-1 hour')`);
}, 30 * 60 * 1000);

// Graceful shutdown
function shutdown() {
  console.log("[shutdown] stopping...");
  stopBot();
  stopNpcTickers();
  clearInterval(cleanupInterval);
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

// Start HTTP server
serve(
  { fetch: app.fetch, port: config.port },
  (info) => {
    console.log(`[server] listening on http://localhost:${info.port}`);
    console.log(`[server] scene URL: http://localhost:${info.port}/scene/CHANNEL`);
    console.log(`[server] auth URL: http://localhost:${info.port}/auth`);
  }
);
