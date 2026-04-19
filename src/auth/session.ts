import { getDb } from "../db/index.js";

interface AuthSession {
  token: string;
  twitch_user_id: string | null;
  twitch_login: string | null;
  twitch_display: string | null;
  did: string | null;
  handle: string | null;
  oauth_state: string | null;
  created_at: string;
}

export function createAuthSession(): string {
  const token = crypto.randomUUID();
  getDb()
    .query("INSERT INTO auth_sessions (token) VALUES (?)")
    .run(token);
  return token;
}

export function getAuthSession(token: string): AuthSession | null {
  return getDb()
    .query("SELECT * FROM auth_sessions WHERE token = ?")
    .get(token) as AuthSession | null;
}

export function updateAuthSession(
  token: string,
  data: Partial<Omit<AuthSession, "token" | "created_at">>
) {
  const fields: string[] = [];
  const values: any[] = [];

  for (const [key, value] of Object.entries(data)) {
    fields.push(`${key} = ?`);
    values.push(value ?? null);
  }

  if (fields.length === 0) return;

  values.push(token);
  getDb()
    .query(`UPDATE auth_sessions SET ${fields.join(", ")} WHERE token = ?`)
    .run(...values);
}

export function deleteAuthSession(token: string) {
  getDb().query("DELETE FROM auth_sessions WHERE token = ?").run(token);
}

export function cleanupExpiredAuthSessions() {
  getDb()
    .query("DELETE FROM auth_sessions WHERE created_at < datetime('now', '-30 days')")
    .run();
}
