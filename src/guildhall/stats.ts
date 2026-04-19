// Guildhall stat system - RMMZ-inspired with guild tier progression

// --- Hero class stat curves (Normal growth: linear interpolation) ---

export const HERO_CURVES = {
  mhp: { base: 450, max: 8000 },
  mmp: { base: 80, max: 800 },
  atk: { base: 25, max: 200 },
  def: { base: 25, max: 180 },
  mat: { base: 20, max: 150 },
  mdf: { base: 20, max: 150 },
  agi: { base: 25, max: 150 },
  luk: { base: 20, max: 130 },
} as const;

export type StatKey = keyof typeof HERO_CURVES;
export type DerivedStats = Record<StatKey, number>;

export function statAtLevel(stat: StatKey, level: number): number {
  const curve = HERO_CURVES[stat];
  return Math.floor(curve.base + (curve.max - curve.base) * ((level - 1) / 98));
}

export function allStatsAtLevel(level: number): DerivedStats {
  return {
    mhp: statAtLevel("mhp", level),
    mmp: statAtLevel("mmp", level),
    atk: statAtLevel("atk", level),
    def: statAtLevel("def", level),
    mat: statAtLevel("mat", level),
    mdf: statAtLevel("mdf", level),
    agi: statAtLevel("agi", level),
    luk: statAtLevel("luk", level),
  };
}

// --- EXP curve (cubic: total EXP needed to reach a given level) ---

export function totalExpForLevel(level: number): number {
  if (level <= 1) return 0;
  return level * level * level;
}

export function expToNextLevel(level: number): number {
  if (level >= 99) return 0;
  return totalExpForLevel(level + 1) - totalExpForLevel(level);
}

export function levelForExp(exp: number): number {
  let level = 1;
  while (level < 99 && exp >= totalExpForLevel(level + 1)) {
    level++;
  }
  return level;
}

// --- Guild tier system ---

export const GUILD_TIERS = [
  { tier: "G", threshold: 0 },
  { tier: "F", threshold: 100 },
  { tier: "E", threshold: 500 },
  { tier: "D", threshold: 2_000 },
  { tier: "C", threshold: 10_000 },
  { tier: "B", threshold: 50_000 },
  { tier: "A", threshold: 200_000 },
  { tier: "S", threshold: 1_000_000 },
] as const;

export type GuildTier = (typeof GUILD_TIERS)[number]["tier"];

export function tierForGuildExp(guildExp: number): GuildTier {
  let result: GuildTier = "G";
  for (const { tier, threshold } of GUILD_TIERS) {
    if (guildExp >= threshold) result = tier;
    else break;
  }
  return result;
}

export function nextTierThreshold(currentTier: GuildTier): number | null {
  const idx = GUILD_TIERS.findIndex((t) => t.tier === currentTier);
  if (idx < 0 || idx >= GUILD_TIERS.length - 1) return null;
  return GUILD_TIERS[idx + 1].threshold;
}
