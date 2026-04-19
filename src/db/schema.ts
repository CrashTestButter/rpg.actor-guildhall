import { Database } from "bun:sqlite";

// --- Versioned migrations -----------------------------------------------------
// Add new schema changes here only - never modify existing entries.

const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `CREATE TABLE IF NOT EXISTS pending_encounters (
      channel      TEXT PRIMARY KEY,
      rewards_json TEXT NOT NULL,
      created_at   TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  },
  {
    version: 2,
    sql: `
      CREATE TABLE IF NOT EXISTS furniture_library (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        channel       TEXT NOT NULL,
        key           TEXT NOT NULL,
        name          TEXT NOT NULL,
        sprite_key    TEXT NOT NULL,
        is_seat       INTEGER NOT NULL DEFAULT 0,
        radius        REAL NOT NULL DEFAULT 0.05,
        sit_direction INTEGER,
        default_scale REAL NOT NULL DEFAULT 1.0,
        sort_order    INTEGER NOT NULL DEFAULT 0,
        is_builtin    INTEGER NOT NULL DEFAULT 0,
        UNIQUE(channel, key)
      );
      CREATE INDEX IF NOT EXISTS idx_furniture_library_channel
        ON furniture_library(channel, sort_order);
    `,
  },
  {
    version: 3,
    sql: `ALTER TABLE channel_config ADD COLUMN gather_duration_ms INTEGER DEFAULT 30000`,
  },
  {
    version: 4,
    sql: `DELETE FROM furniture_library WHERE is_builtin = 1 AND key NOT IN ('campfire', 'stool')`,
  },
  {
    version: 5,
    sql: `CREATE TABLE IF NOT EXISTS npc_blacklist (
      channel   TEXT NOT NULL,
      did       TEXT NOT NULL,
      handle    TEXT NOT NULL DEFAULT '',
      added_at  TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (channel, did)
    )`,
  },
  {
    version: 6,
    sql: `
      CREATE TABLE IF NOT EXISTS encounter_history (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        channel       TEXT NOT NULL,
        monster_name  TEXT NOT NULL,
        monster_dr    INTEGER NOT NULL,
        party_size    INTEGER NOT NULL,
        median_level  INTEGER NOT NULL,
        suggested_dr  INTEGER NOT NULL,
        victory       INTEGER NOT NULL DEFAULT 0,
        created_at    TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_encounter_history_channel ON encounter_history(channel, created_at DESC);
    `,
  },
  {
    version: 7,
    sql: `ALTER TABLE encounter_history ADD COLUMN monsters_json TEXT`,
  },
  {
    version: 8,
    sql: `ALTER TABLE encounter_history ADD COLUMN monster_count INTEGER NOT NULL DEFAULT 1`,
  },
];

function runMigrations(db: Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL DEFAULT 0)`);
  const row = db.query(`SELECT version FROM schema_version LIMIT 1`).get() as { version: number } | null;
  if (!row) {
    db.query(`INSERT INTO schema_version VALUES (0)`).run();
  }
  const { version: current } = db.query(`SELECT version FROM schema_version LIMIT 1`).get() as { version: number };
  for (const m of MIGRATIONS.filter((m) => m.version > current)) {
    db.exec(m.sql);
    db.query(`UPDATE schema_version SET version = ?`).run(m.version);
    console.log(`[db] migration v${m.version} applied`);
  }
}

// --- Schema init --------------------------------------------------------------

export function initSchema(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS character_cache (
      did          TEXT PRIMARY KEY,
      handle       TEXT NOT NULL,
      display_name TEXT,
      sprite_url   TEXT,
      sprite_meta  TEXT,
      stats_summary TEXT,
      cached_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_cache_handle
      ON character_cache(handle);

    CREATE TABLE IF NOT EXISTS scene_characters (
      channel      TEXT NOT NULL,
      twitch_user  TEXT NOT NULL,
      did          TEXT,
      handle       TEXT NOT NULL,
      display_name TEXT,
      sprite_url   TEXT,
      position     INTEGER NOT NULL,
      joined_at    TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (channel, twitch_user)
    );

    CREATE TABLE IF NOT EXISTS channel_config (
      channel            TEXT PRIMARY KEY,
      max_characters     INTEGER DEFAULT 12,
      npc_enabled        INTEGER DEFAULT 1,
      npc_interval_ms    INTEGER DEFAULT 60000,
      sprite_scale       INTEGER DEFAULT 3,
      ground_y           REAL DEFAULT 0.82,
      bonfire_enabled    INTEGER DEFAULT 1, -- unused; kept for DB compatibility
      show_labels        INTEGER DEFAULT 1,
      behavior           TEXT DEFAULT 'sit',
      scene_title        TEXT DEFAULT 'Guildhall',
      wander_interval_ms INTEGER DEFAULT 15000,
      npc_count          INTEGER DEFAULT 3,
      npc_replace_chance INTEGER DEFAULT 30,
      scene_width        INTEGER DEFAULT 1920,
      scene_height       INTEGER DEFAULT 1080,
      walk_speed         REAL DEFAULT 0.5
    );

    -- Named render layers per channel (controls draw order)
    CREATE TABLE IF NOT EXISTS scene_layers (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      channel     TEXT NOT NULL,
      name        TEXT NOT NULL,
      sort_order  INTEGER NOT NULL DEFAULT 0,
      is_special  INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_layers_channel
      ON scene_layers(channel);

    -- Placed furniture items per channel
    CREATE TABLE IF NOT EXISTS scene_furniture (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      channel     TEXT NOT NULL,
      sprite_key  TEXT NOT NULL,
      x           REAL NOT NULL,
      y           REAL NOT NULL,
      scale       REAL DEFAULT 1.0,
      is_seat     INTEGER DEFAULT 0,
      z_index     INTEGER DEFAULT 0,
      layer_id    INTEGER,
      radius      REAL DEFAULT 0.05,
      sit_direction INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_furniture_channel
      ON scene_furniture(channel);

    -- Registered channels (auto-created when a user logs in via Twitch)
    CREATE TABLE IF NOT EXISTS registered_channels (
      channel         TEXT PRIMARY KEY,
      twitch_user_id  TEXT NOT NULL,
      registered_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Verified Twitch <-> Bluesky identity links
    CREATE TABLE IF NOT EXISTS verified_links (
      twitch_user_id  TEXT PRIMARY KEY,
      twitch_login    TEXT NOT NULL,
      twitch_display  TEXT,
      did             TEXT NOT NULL UNIQUE,
      handle          TEXT NOT NULL,
      linked_at       TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_verified_links_login
      ON verified_links(twitch_login);

    -- Web auth sessions (bridges Twitch OAuth step to Bluesky OAuth step)
    CREATE TABLE IF NOT EXISTS auth_sessions (
      token              TEXT PRIMARY KEY,
      twitch_user_id     TEXT,
      twitch_login       TEXT,
      twitch_display     TEXT,
      did                TEXT,
      handle             TEXT,
      oauth_state        TEXT,
      created_at         TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- AT Protocol OAuth session storage (used by @atproto/oauth-client-node)
    CREATE TABLE IF NOT EXISTS atproto_oauth_sessions (
      sub            TEXT PRIMARY KEY,
      session_data   TEXT NOT NULL,
      updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- AT Protocol OAuth state storage (used by @atproto/oauth-client-node)
    CREATE TABLE IF NOT EXISTS atproto_oauth_states (
      key            TEXT PRIMARY KEY,
      state_data     TEXT NOT NULL,
      created_at     TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Guildhall persistent player stats
    CREATE TABLE IF NOT EXISTS player_stats (
      did          TEXT PRIMARY KEY,
      level        INTEGER NOT NULL DEFAULT 1,
      exp          INTEGER NOT NULL DEFAULT 0,
      gold         INTEGER NOT NULL DEFAULT 0,
      guild_exp    INTEGER NOT NULL DEFAULT 0,
      guild_tier   TEXT NOT NULL DEFAULT 'G',
      current_hp   INTEGER NOT NULL DEFAULT 450,
      current_mp   INTEGER NOT NULL DEFAULT 80,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Migrate existing databases - add new channel_config columns
  const migrations = [
    "ALTER TABLE channel_config ADD COLUMN bonfire_enabled INTEGER DEFAULT 1",
    "ALTER TABLE channel_config ADD COLUMN show_labels INTEGER DEFAULT 1",
    "ALTER TABLE channel_config ADD COLUMN behavior TEXT DEFAULT 'sit'",
    "ALTER TABLE channel_config ADD COLUMN scene_title TEXT DEFAULT 'Guildhall'",
    "ALTER TABLE channel_config ADD COLUMN wander_interval_ms INTEGER DEFAULT 15000",
    "ALTER TABLE scene_furniture ADD COLUMN radius REAL DEFAULT 0.05",
    "ALTER TABLE channel_config ADD COLUMN npc_count INTEGER DEFAULT 3",
    "ALTER TABLE channel_config ADD COLUMN npc_replace_chance INTEGER DEFAULT 30",
    "ALTER TABLE channel_config ADD COLUMN scene_width INTEGER DEFAULT 1920",
    "ALTER TABLE channel_config ADD COLUMN scene_height INTEGER DEFAULT 1080",
    "ALTER TABLE scene_furniture ADD COLUMN sit_direction INTEGER",
    "ALTER TABLE scene_characters ADD COLUMN level INTEGER DEFAULT 1",
    "ALTER TABLE scene_characters ADD COLUMN guild_tier TEXT DEFAULT 'G'",
    "ALTER TABLE scene_furniture ADD COLUMN layer_id INTEGER",
    "ALTER TABLE scene_furniture ADD COLUMN anim_cols INTEGER",
    "ALTER TABLE scene_furniture ADD COLUMN anim_frame_width INTEGER",
    "ALTER TABLE scene_furniture ADD COLUMN anim_frame_height INTEGER",
    "ALTER TABLE scene_furniture ADD COLUMN anim_speed INTEGER DEFAULT 150",
    "ALTER TABLE scene_furniture ADD COLUMN anim_row INTEGER DEFAULT 0",
    "ALTER TABLE scene_furniture ADD COLUMN seats_json TEXT",
    "ALTER TABLE furniture_library ADD COLUMN seats_json TEXT",
    "ALTER TABLE channel_config ADD COLUMN walk_speed REAL DEFAULT 3.0",
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch (err) {
      const msg = String(err);
      if (!msg.includes("already exists") && !msg.includes("duplicate column")) {
        console.error("[db] migration failed:", msg);
        throw err;
      }
    }
  }

  runMigrations(db);
}
