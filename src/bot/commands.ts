import { resolveCharacter } from "../character/resolver.js";
import {
  joinScene,
  leaveScene,
  getSceneCharacters,
  emitFlex,
  emitFightJoin,
} from "../scene/manager.js";
import {
  getVerifiedLinkByTwitchId,
  deleteVerifiedLink,
  updateTwitchLogin,
} from "../auth/verified-links.js";
import { getOrCreatePlayerAsync } from "../guildhall/player.js";
import { config } from "../config.js";
import { joinGather, getGather } from "../guildhall/gather.js";

const TIER_LABELS: Record<string, string> = {
  G: "G-Tier", D: "D-Tier", C: "C-Tier", B: "B-Tier", A: "A-Tier", S: "S-Tier",
};

interface CommandResult {
  reply: string;
}

export async function handleJoin(
  channel: string,
  twitchUser: string,
  twitchUserId: string,
  args: string[]
): Promise<CommandResult> {
  // Look up verified link
  const link = getVerifiedLinkByTwitchId(twitchUserId);

  if (!link) {
    const authUrl = `${config.publicUrl}/auth`;
    return {
      reply: `@${twitchUser} Link your Bluesky account first at ${authUrl} - then just type !join`,
    };
  }

  // Opportunistically update login/display if it changed
  if (link.twitch_login !== twitchUser.toLowerCase()) {
    updateTwitchLogin(twitchUserId, twitchUser.toLowerCase(), twitchUser);
  }

  // If they passed a handle argument, it must match their verified link
  if (args[0] && args[0].toLowerCase() !== link.handle.toLowerCase()) {
    return {
      reply: `@${twitchUser} Your verified Bluesky account is @${link.handle}. Use !join with no arguments, or visit ${config.publicUrl}/auth to change your link.`,
    };
  }

  const character = await resolveCharacter(link.handle);
  if (!character) {
    return {
      reply: `@${twitchUser} Couldn't load your rpg.actor character for @${link.handle}. Make sure you have a character at rpg.actor!`,
    };
  }

  // Get or create guildhall stats (seeds from PDS if first time)
  const player = await getOrCreatePlayerAsync(character.did);

  const result = joinScene(channel, twitchUser.toLowerCase(), character, {
    level: player.level,
    guildTier: player.guildTier,
  });
  if (!result) {
    return {
      reply: `@${twitchUser} The guildhall is full! Try again later.`,
    };
  }

  const name = character.displayName || character.handle;
  const spriteNote = character.spriteUrl
    ? ""
    : " (no sprite found, using placeholder)";
  const tierLabel = `[${player.guildTier}-Tier Lv.${player.level}]`;
  return {
    reply: `@${twitchUser} ${name} ${tierLabel} joined the guildhall!${spriteNote}`,
  };
}

export function handleLeave(
  channel: string,
  twitchUser: string
): CommandResult {
  const left = leaveScene(channel, twitchUser.toLowerCase());
  if (!left) {
    return { reply: `@${twitchUser} You're not at the guildhall.` };
  }
  return { reply: `@${twitchUser} left the guildhall. Safe travels!` };
}

export function handleGuildhall(channel: string): CommandResult {
  const chars = getSceneCharacters(channel);
  if (chars.length === 0) {
    return {
      reply: `The guildhall is empty. Link your account at ${config.publicUrl}/auth and type !join to sit down!`,
    };
  }

  const names = chars.map((c) => c.displayName || c.handle).join(", ");
  return {
    reply: `Around the guildhall (${chars.length}): ${names}`,
  };
}

export function handleUnlink(
  twitchUser: string,
  twitchUserId: string
): CommandResult {
  const deleted = deleteVerifiedLink(twitchUserId);
  if (!deleted) {
    return { reply: `@${twitchUser} You don't have a linked account.` };
  }
  return {
    reply: `@${twitchUser} Your accounts have been unlinked. Visit ${config.publicUrl}/auth to link again.`,
  };
}

export async function handleFlex(
  channel: string,
  twitchUser: string,
  twitchUserId: string
): Promise<CommandResult> {
  const link = getVerifiedLinkByTwitchId(twitchUserId);
  if (!link) {
    return { reply: `@${twitchUser} Link your account at ${config.publicUrl}/auth first!` };
  }

  const onScene = getSceneCharacters(channel).some(
    (c) => c.twitchUser === twitchUser.toLowerCase()
  );
  if (!onScene) {
    return { reply: `@${twitchUser} You need to !join the guildhall before you can flex!` };
  }

  const player = await getOrCreatePlayerAsync(link.did);
  emitFlex(channel, twitchUser.toLowerCase(), player.guildTier, player.level);

  const tierLabel = TIER_LABELS[player.guildTier] ?? player.guildTier;
  return {
    reply: `@${twitchUser} flexes their ${tierLabel} rank at Level ${player.level}! 💪`,
  };
}

export async function handleFight(
  channel: string,
  twitchUser: string,
  twitchUserId: string
): Promise<CommandResult> {
  if (!getGather(channel)) {
    return { reply: `@${twitchUser} No encounter is being assembled right now.` };
  }
  const link = getVerifiedLinkByTwitchId(twitchUserId);
  if (!link) {
    return { reply: `@${twitchUser} Link your account at ${config.publicUrl}/auth first!` };
  }
  const onScene = getSceneCharacters(channel).some(c => c.twitchUser === twitchUser.toLowerCase());
  if (!onScene) {
    return { reply: `@${twitchUser} You need to !join the guildhall first!` };
  }
  const character = await resolveCharacter(link.handle);
  const displayName = character?.displayName || link.handle;
  const spriteUrl = character?.spriteUrl || null;
  const result = joinGather(channel, twitchUser.toLowerCase(), displayName, spriteUrl);
  if (result === "already_in") {
    return { reply: `@${twitchUser} You're already in the party!` };
  }
  emitFightJoin(channel, twitchUser.toLowerCase(), displayName, spriteUrl);
  const gather = getGather(channel)!;
  const count = gather.participants.size;
  return { reply: `@${twitchUser} draws their weapon and joins the fight! (${count} fighter${count !== 1 ? "s" : ""} assembled)` };
}

export function handleLink(
  twitchUser: string,
  twitchUserId: string
): CommandResult {
  const link = getVerifiedLinkByTwitchId(twitchUserId);
  if (link) {
    return {
      reply: `@${twitchUser} You're already linked to @${link.handle}. Type !join to enter the guildhall, or !unlink to disconnect.`,
    };
  }
  return {
    reply: `@${twitchUser} Visit ${config.publicUrl}/auth to link your Twitch and Bluesky accounts.`,
  };
}

