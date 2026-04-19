import { getDb } from "../db/index.js";

interface VerifiedLink {
  twitch_user_id: string;
  twitch_login: string;
  twitch_display: string | null;
  did: string;
  handle: string;
  linked_at: string;
  updated_at: string;
}

export function createVerifiedLink(
  twitchUserId: string,
  twitchLogin: string,
  twitchDisplay: string | null,
  did: string,
  handle: string
) {
  getDb()
    .query(
      `INSERT OR REPLACE INTO verified_links
       (twitch_user_id, twitch_login, twitch_display, did, handle, linked_at, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
    )
    .run(twitchUserId, twitchLogin, twitchDisplay, did, handle);
}

export function getVerifiedLinkByTwitchId(
  twitchUserId: string
): VerifiedLink | null {
  return getDb()
    .query("SELECT * FROM verified_links WHERE twitch_user_id = ?")
    .get(twitchUserId) as VerifiedLink | null;
}

export function getVerifiedLinkByTwitchLogin(
  twitchLogin: string
): VerifiedLink | null {
  return getDb()
    .query("SELECT * FROM verified_links WHERE twitch_login = ?")
    .get(twitchLogin.toLowerCase()) as VerifiedLink | null;
}

export function getVerifiedLinkByDid(did: string): VerifiedLink | null {
  return getDb()
    .query("SELECT * FROM verified_links WHERE did = ?")
    .get(did) as VerifiedLink | null;
}

export function deleteVerifiedLink(twitchUserId: string): boolean {
  const result = getDb()
    .query("DELETE FROM verified_links WHERE twitch_user_id = ?")
    .run(twitchUserId);
  return result.changes > 0;
}

export function updateTwitchLogin(
  twitchUserId: string,
  twitchLogin: string,
  twitchDisplay: string | null
) {
  getDb()
    .query(
      `UPDATE verified_links SET twitch_login = ?, twitch_display = ?, updated_at = datetime('now')
       WHERE twitch_user_id = ?`
    )
    .run(twitchLogin, twitchDisplay, twitchUserId);
}
