import { getDb } from "../db/index.js";

interface RegisteredChannel {
  channel: string;
  twitch_user_id: string;
  registered_at: string;
}

export function registerChannel(channel: string, twitchUserId: string) {
  getDb()
    .query(
      `INSERT OR IGNORE INTO registered_channels (channel, twitch_user_id)
       VALUES (?, ?)`
    )
    .run(channel.toLowerCase(), twitchUserId);
}

export function getRegisteredChannels(): string[] {
  const rows = getDb()
    .query("SELECT channel FROM registered_channels")
    .all() as { channel: string }[];
  return rows.map((r) => r.channel);
}

export function isRegisteredChannel(channel: string): boolean {
  const row = getDb()
    .query("SELECT 1 FROM registered_channels WHERE channel = ?")
    .get(channel.toLowerCase());
  return !!row;
}
