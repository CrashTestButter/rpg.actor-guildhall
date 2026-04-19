import { EventEmitter } from "events";
import type { ResolvedCharacter } from "../character/resolver.js";
import type { SceneCharacter, SceneEvent } from "./types.js";

export const sceneBus = new EventEmitter();
sceneBus.setMaxListeners(100);

export function emitChat(channel: string, twitchUser: string, message: string) {
  sceneBus.emit(channel, {
    type: "chat",
    channel,
    twitchUser,
    message,
  } as SceneEvent);
}

export function emitFlex(channel: string, twitchUser: string, guildTier: string, level: number) {
  sceneBus.emit(channel, {
    type: "flex",
    channel,
    twitchUser,
    guildTier,
    level,
  } as SceneEvent);
}

export function emitEncounterPreview(channel: string, monster: any, gatherMs: number, gatherEndsAt: number, monsters?: any[]): void {
  sceneBus.emit(channel, {
    type: "encounter_preview",
    channel,
    monster,
    monsters: monsters ?? [monster],
    gatherMs,
    gatherEndsAt,
  } as SceneEvent);
}

export function emitFightJoin(channel: string, twitchUser: string, displayName: string, spriteUrl: string | null): void {
  sceneBus.emit(channel, {
    type: "fight_join",
    channel,
    twitchUser,
    displayName,
    spriteUrl,
  } as SceneEvent);
}

export function emitNpcDismiss(channel: string, spriteUrl: string): void {
  sceneBus.emit(channel, {
    type: "npc_dismiss",
    channel,
    spriteUrl,
  } as SceneEvent);
}

export function emitEncounterCancelled(channel: string): void {
  sceneBus.emit(channel, {
    type: "encounter_cancelled",
    channel,
  } as SceneEvent);
}

export function emitNpc(channel: string, character: ResolvedCharacter) {
  const direction = Math.random() > 0.5 ? "left-to-right" : "right-to-left";

  sceneBus.emit(channel, {
    type: "npc",
    channel,
    character: {
      twitchUser: `npc_${character.did.slice(-8)}`,
      handle: character.handle,
      displayName: character.displayName,
      did: character.did,
      spriteUrl: character.spriteUrl,
      position: -1,
      level: 1,
      guildTier: "G",
    } as SceneCharacter,
    direction,
  } as SceneEvent);
}
