import { NodeOAuthClient, JoseKey } from "@atproto/oauth-client-node";
import { requestLocalLock } from "@atproto/oauth-client";
import type {
  NodeSavedSession,
  NodeSavedSessionStore,
  NodeSavedState,
  NodeSavedStateStore,
} from "@atproto/oauth-client-node";
import { getDb } from "../db/index.js";
import { config } from "../config.js";

function createSessionStore(): NodeSavedSessionStore {
  return {
    async get(sub: string) {
      const row = getDb()
        .query("SELECT session_data FROM atproto_oauth_sessions WHERE sub = ?")
        .get(sub) as { session_data: string } | null;
      return row ? JSON.parse(row.session_data) : undefined;
    },
    async set(sub: string, session: NodeSavedSession) {
      getDb()
        .query(
          `INSERT OR REPLACE INTO atproto_oauth_sessions (sub, session_data, updated_at)
           VALUES (?, ?, datetime('now'))`
        )
        .run(sub, JSON.stringify(session));
    },
    async del(sub: string) {
      getDb()
        .query("DELETE FROM atproto_oauth_sessions WHERE sub = ?")
        .run(sub);
    },
  };
}

function createStateStore(): NodeSavedStateStore {
  return {
    async get(key: string) {
      const row = getDb()
        .query("SELECT state_data FROM atproto_oauth_states WHERE key = ?")
        .get(key) as { state_data: string } | null;
      if (!row) return undefined;
      return JSON.parse(row.state_data);
    },
    async set(key: string, state: NodeSavedState) {
      getDb()
        .query(
          `INSERT OR REPLACE INTO atproto_oauth_states (key, state_data, created_at)
           VALUES (?, ?, datetime('now'))`
        )
        .run(key, JSON.stringify(state));
    },
    async del(key: string) {
      getDb().query("DELETE FROM atproto_oauth_states WHERE key = ?").run(key);
    },
  };
}

let _client: NodeOAuthClient | null = null;

const isLocalDev =
  config.publicUrl.includes("localhost") ||
  config.publicUrl.includes("127.0.0.1");

export async function getAtprotoOAuthClient(): Promise<NodeOAuthClient> {
  if (_client) return _client;

  const commonOpts = {
    stateStore: createStateStore(),
    sessionStore: createSessionStore(),
    requestLock: requestLocalLock,
  };

  if (isLocalDev) {
    _client = new NodeOAuthClient({
      clientMetadata: {
        client_id: `http://localhost?redirect_uri=${encodeURIComponent(
          `http://127.0.0.1:${config.port}/auth/atproto/callback`
        )}&scope=${encodeURIComponent("atproto repo:actor.rpg.stats")}`,
        client_name: "RPG Actor Guildhall",
        client_uri: config.publicUrl,
        redirect_uris: [
          `http://127.0.0.1:${config.port}/auth/atproto/callback`,
        ],
        scope: "atproto repo:actor.rpg.stats",
        token_endpoint_auth_method: "none",
        dpop_bound_access_tokens: true,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        application_type: "native",
      },
      ...commonOpts,
    } as any);
  } else {
    const privateKeyJwk = config.atproto.oauthPrivateKeyJwk;
    if (!privateKeyJwk) {
      throw new Error(
        "OAUTH_PRIVATE_KEY_JWK not set. Generate one with:\n" +
          'bun -e "import { JoseKey } from \'@atproto/jwk-jose\'; JoseKey.generate([\'ES256\'], \'guildhall-key-1\').then(k => console.log(JSON.stringify(k.privateJwk)))"'
      );
    }

    const parsed = JSON.parse(privateKeyJwk);
    if (!parsed.kid) parsed.kid = "guildhall-key-1";
    delete parsed.use; // deprecated - replaced by key_ops
    parsed.key_ops = ["sign"];
    if (!parsed.alg) parsed.alg = "ES256";
    const key = await JoseKey.fromJWK(JSON.stringify(parsed));

    const { d: _, key_ops: __, ...publicBase } = parsed;
    const publicJwk = { ...publicBase, key_ops: ["verify"] };

    _client = new NodeOAuthClient({
      clientMetadata: {
        client_id: `${config.publicUrl}/auth/atproto/client-metadata.json`,
        client_name: "RPG Actor Guildhall",
        client_uri: config.publicUrl,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        scope: "atproto repo:actor.rpg.stats",
        redirect_uris: [`${config.publicUrl}/auth/atproto/callback`],
        token_endpoint_auth_method: "private_key_jwt",
        token_endpoint_auth_signing_alg: "ES256",
        dpop_bound_access_tokens: true,
        jwks: { keys: [publicJwk] },
      },
      keyset: [key],
      ...commonOpts,
    } as any);
  }

  return _client;
}

export { isLocalDev };

export function cleanupExpiredStates() {
  getDb()
    .query(
      "DELETE FROM atproto_oauth_states WHERE created_at < datetime('now', '-1 hour')"
    )
    .run();
}
