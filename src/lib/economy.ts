import { ADVERTISE_USDT_WALLET } from "@/config/advertise";
import { SOCIAL_LINKS } from "@/config/social-links";

export const STORE = {
  vip: { stars: 5, usdt: 0.15, spins: 0, xp: 0 },
  mega: { stars: 50, usdt: 1, spins: 15, xp: 10000 },
  spin: { stars: 10 },
} as const;

export const USDT_WALLET = ADVERTISE_USDT_WALLET;
export const WHEEL = ["50 XP", "150 XP", "0.10 Stars", "0.25 Stars", "Try Again", "2x XP"] as const;
export const WITHDRAW_MINIMUM = 25;
export const WITHDRAW_MIN_REFERRALS = 3;
export const QUALIFIED_REFERRAL_MIN_ADS = 5;
export const STARS_PER_USDT = 50;
export const AD_PACKAGE = { size: 100, stars: 250, usdt: 5 } as const;
export const ADSGRAM_BLOCK_ID = "64910";
export const AD_WATCH_REWARD_STARS = 0.05;
export const AD_WATCH_DAILY_LIMIT = 20;
export const YOUTUBE_TASK_REWARD_STARS = 0.5;
export const SOCIAL_TASKS = [
  {
    id: "instagram" as const,
    title: "Follow on Instagram",
    description: "Follow our official Instagram page to earn Stars.",
    url: SOCIAL_LINKS.instagram,
    rewardStars: 0.25,
    waitSeconds: 5,
  },
  {
    id: "tiktok" as const,
    title: "Follow on TikTok",
    description: "Follow our official TikTok account to earn Stars.",
    url: SOCIAL_LINKS.tiktok,
    rewardStars: 0.25,
    waitSeconds: 5,
  },
] as const;

export const REFERRAL_MILESTONES = [
  { count: 1, spins: 2, xp: 500, stars: 0, label: "2 spins + 500 XP" },
  { count: 3, spins: 5, xp: 2000, stars: 0, label: "5 spins + 2,000 XP + 1.5x pool" },
  { count: 5, spins: 0, xp: 0, stars: 10, label: "10 Stars + 2x pool" },
  { count: 10, spins: 0, xp: 0, stars: 25, label: "25 Stars + permanent 3x XP" },
] as const;

export function formatStars(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return (Math.round(safe * 100) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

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
  return Math.round((stars / STARS_PER_USDT) * 100) / 100;
}
