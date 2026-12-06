export const STORE = { vip: { stars: 50, usdt: 5, xp: 1000 }, mega: { usdt: 10, xp: 10000 }, spin: { stars: 10 } } as const;
export const USDT_WALLET = "TNLJc1jdcfEZiuH9zDAbeiftEY4mQHmnNp";
export const WHEEL = ["50 XP", "150 XP", "1 Star", "2 Stars", "Try Again", "2x XP"] as const;
export function wheelIndex(roll: number) {
  if (!Number.isInteger(roll) || roll < 0 || roll >= 10000) throw new Error("Invalid roll");
  return roll < 300 ? 2 : roll < 500 ? 3 : roll < 4500 ? 0 : roll < 7500 ? 1 : roll < 9000 ? 4 : 5;
}
export function levelOf(xp: number) { return { level: Math.floor(xp / 1000) + 1, progress: xp % 1000 }; }