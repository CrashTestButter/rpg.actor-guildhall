interface GatherParticipant {
  displayName: string;
  spriteUrl: string | null;
}

interface GatherState {
  monster: any;
  apiBase: string;
  participants: Map<string, GatherParticipant>;
  endsAt: number;
  timer: ReturnType<typeof setTimeout>;
}

const activeGathers = new Map<string, GatherState>();

export function startGather(
  channel: string,
  monster: any,
  apiBase: string,
  gatherMs: number,
  onExpire: (participants: Map<string, GatherParticipant>) => Promise<void>
): void {
  const existing = activeGathers.get(channel);
  if (existing) {
    clearTimeout(existing.timer);
  }

  const endsAt = Date.now() + gatherMs;
  const timer = setTimeout(async () => {
    const state = activeGathers.get(channel);
    if (!state) return;
    activeGathers.delete(channel);
    await onExpire(state.participants);
  }, gatherMs);

  activeGathers.set(channel, {
    monster,
    apiBase,
    participants: new Map(),
    endsAt,
    timer,
  });
}

export function joinGather(
  channel: string,
  twitchUser: string,
  displayName: string,
  spriteUrl: string | null
): "ok" | "no_gather" | "already_in" {
  const state = activeGathers.get(channel);
  if (!state) return "no_gather";
  if (state.participants.has(twitchUser)) return "already_in";
  state.participants.set(twitchUser, { displayName, spriteUrl });
  return "ok";
}

export function getGather(channel: string): GatherState | undefined {
  return activeGathers.get(channel);
}

export function cancelGather(channel: string): void {
  const state = activeGathers.get(channel);
  if (!state) return;
  clearTimeout(state.timer);
  activeGathers.delete(channel);
}
