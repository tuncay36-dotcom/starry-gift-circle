export const FEE_PERCENT = 15;

export const GIFTS = [
  { id: "rose", name: "Rose", emoji: "🌹", stars: 20 },
  { id: "cake", name: "Cake", emoji: "🎂", stars: 60 },
  { id: "trophy", name: "Trophy", emoji: "🏆", stars: 100 },
  { id: "diamond", name: "Diamond", emoji: "💎", stars: 200 },
  { id: "rocket", name: "Rocket", emoji: "🚀", stars: 500 },
] as const;

export type GiftId = (typeof GIFTS)[number]["id"];

/** 15% to the Admin Wallet; the recipient gets the remainder. */
export function splitAmount(amount: number): { fee: number; net: number } {
  const fee = Math.round((amount * FEE_PERCENT) / 100);
  return { fee, net: amount - fee };
}
