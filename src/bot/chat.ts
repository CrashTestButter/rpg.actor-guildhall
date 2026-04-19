import tmi from "tmi.js";
import { config } from "../config.js";
import {
  handleJoin,
  handleLeave,
  handleGuildhall,
  handleUnlink,
  handleLink,
  handleFlex,
  handleFight,
} from "./commands.js";
import { emitChat, getSceneCharacters } from "../scene/manager.js";

let client: tmi.Client | null = null;

export async function startBot(): Promise<void> {
  if (!config.twitch.botUsername || !config.twitch.botToken) {
    console.log("[bot] TWITCH_BOT_USERNAME or TWITCH_BOT_TOKEN not set, skipping bot");
    return;
  }

  client = new tmi.Client({
    options: { debug: false },
    identity: {
      username: config.twitch.botUsername,
      password: config.twitch.botToken,
    },
    channels: [], // channels joined dynamically
  });

  client.on("message", async (_channel, tags, message, self) => {
    if (self) return;

    const channel = _channel.replace("#", "").toLowerCase();
    const twitchUserId = tags["user-id"] || "";
    const twitchUser = tags.username || "anonymous";
    const msg = message.trim();

    if (!msg.startsWith("!")) {
      // Forward chat to scene if this user has a character on screen
      const chars = getSceneCharacters(channel);
      if (chars.some((c) => c.twitchUser === twitchUser.toLowerCase())) {
        emitChat(channel, twitchUser.toLowerCase(), msg);
      }
      return;
    }

    const parts = msg.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    let result;

    switch (cmd) {
      case "!join":
        result = await handleJoin(channel, twitchUser, twitchUserId, args);
        break;
      case "!leave":
        result = handleLeave(channel, twitchUser);
        break;
      case "!guildhall":
        result = handleGuildhall(channel);
        break;
      case "!unlink":
        result = handleUnlink(twitchUser, twitchUserId);
        break;
      case "!link":
        result = handleLink(twitchUser, twitchUserId);
        break;
      case "!flex":
        result = await handleFlex(channel, twitchUser, twitchUserId);
        break;
      case "!fight":
        result = await handleFight(channel, twitchUser, twitchUserId);
        break;
      default:
        return;
    }

    if (result?.reply) {
      client!.say(_channel, result.reply).catch((err: any) => {
        console.error("[bot] failed to send message:", err.message);
      });
    }
  });

  client.on("connected", () => {
    console.log("[bot] connected to Twitch");
  });

  client.on("disconnected", (reason: string) => {
    console.log(`[bot] disconnected: ${reason}`);
  });

  await client.connect();
}

// Join a channel dynamically - safe to call multiple times
export function joinBotChannel(channel: string) {
  if (!client) return;
  const ch = channel.toLowerCase();
  client.join(ch).then(() => {
    console.log(`[bot] joined #${ch}`);
  }).catch((err: any) => {
    // "No response from Twitch" just means already joined
    if (!String(err).includes("already")) {
      console.error(`[bot] failed to join #${ch}:`, err);
    }
  });
}

export function stopBot() {
  if (client) {
    client.disconnect().catch(() => {});
    client = null;
  }
}
