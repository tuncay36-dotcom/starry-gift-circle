export const STORE = {
  vip: { stars: 1, usdt: 0.05, spins: 0, xp: 0 },
  mega: { stars: 50, usdt: 1, spins: 15, xp: 10000 },
  spin: { stars: 10 },
} as const;

export const USDT_WALLET = "TNLJc1jdcfEZiuH9zDAbeiftEY4mQHmnNp";
export const WHEEL = ["50 XP", "150 XP", "1 Star", "2 Stars", "Try Again", "2x XP"] as const;
export const WITHDRAW_MINIMUM = 100;
export const STARS_PER_USDT = 50;
export const AD_PACKAGE = { size: 100, stars: 250, usdt: 5 } as const;
export const REFERRAL_MILESTONES = [
  { count: 1, spins: 2, xp: 500, stars: 0, label: "2 spins + 500 XP" },
  { count: 3, spins: 5, xp: 2000, stars: 0, label: "5 spins + 2,000 XP + 1.5x pool" },
  { count: 5, spins: 0, xp: 0, stars: 10, label: "10 Stars + 2x pool" },
  { count: 10, spins: 0, xp: 0, stars: 25, label: "25 Stars + permanent 3x XP" },
] as const;

export function wheelIndex(roll: number) {
  if (!Number.isInteger(roll) || roll < 0 || roll >= 10000) throw new Error("Invalid roll");
  return roll < 300 ? 2 : roll < 500 ? 3 : roll < 4500 ? 0 : roll < 7500 ? 1 : roll < 9000 ? 4 : 5;
}

/** Total XP thresholds use 1,000 XP first, then 1.5x per level. */
export function levelOf(xp: number) {
  const total = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.log1p(total / 2000) / Math.log(1.5)) + 1;
  const startXp = Math.ceil(2000 * (Math.pow(1.5, level - 1) - 1));
  const nextXp = Math.ceil(2000 * (Math.pow(1.5, level) - 1));
  return { level, progress: total - startXp, required: nextXp - startXp, nextXp };
}

export function usdtEquivalent(stars: number) {
  return stars / STARS_PER_USDT;
}
