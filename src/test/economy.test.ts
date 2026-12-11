import { describe, expect, it } from "vitest";
import {
  ADVERTISE_PACKAGES,
  ADVERTISE_PLATFORMS,
  ADVERTISE_USDT_NETWORK,
  ADVERTISE_USDT_WALLET,
  SPONSORED_TASK_REWARD_STARS,
  getAdvertisePackage,
  isValidPlatformUrl,
} from "@/config/advertise";
import { SOCIAL_LINKS } from "@/config/social-links";
import {
  ADSGRAM_BLOCK_ID,
  AD_PACKAGE,
  AD_WATCH_DAILY_LIMIT,
  AD_WATCH_REWARD_STARS,
  QUALIFIED_REFERRAL_MIN_ADS,
  REFERRAL_MILESTONES,
  SOCIAL_TASKS,
  STORE,
  WHEEL,
  WITHDRAW_MINIMUM,
  WITHDRAW_MIN_REFERRALS,
  YOUTUBE_TASK_REWARD_STARS,
  formatStars,
  levelOf,
  usdtEquivalent,
  wheelIndex,
} from "@/lib/economy";

describe("GameLevel upgraded economy", () => {
  it("charges 5 Stars or 0.15 USDT for VIP", () => {
    expect(STORE.vip).toMatchObject({ stars: 5, usdt: 0.15 });
  });

  it("charges 50 Stars or 1 USDT for Mega with 15 spins and 10,000 XP", () => {
    expect(STORE.mega).toMatchObject({ stars: 50, usdt: 1, spins: 15, xp: 10000 });
  });

  it("formats Stars balances with 2 decimal places", () => {
    expect(formatStars(0)).toBe("0.00");
    expect(formatStars(0.05)).toBe("0.05");
    expect(formatStars(0.1)).toBe("0.10");
    expect(formatStars(0.25)).toBe("0.25");
    expect(formatStars(15.5)).toBe("15.50");
  });

  it("starts level 2 at 1,000 XP and scales later thresholds by 1.5x", () => {
    expect(levelOf(999).level).toBe(1);
    expect(levelOf(1000).level).toBe(2);
    expect(levelOf(2499).level).toBe(2);
    expect(levelOf(2500).level).toBe(3);
    expect(levelOf(5125).level).toBe(4);
  });

  it("requires VIP, 3 qualified referrals (each with >= 5 ads), and a 25 Stars minimum for withdrawals", () => {
    expect(WITHDRAW_MINIMUM).toBe(25);
    expect(WITHDRAW_MIN_REFERRALS).toBe(3);
    expect(QUALIFIED_REFERRAL_MIN_ADS).toBe(5);
    expect(usdtEquivalent(WITHDRAW_MINIMUM)).toBe(0.5);
  });

  it("configures Adsgram Watch Ad & Earn, central social links, and YouTube Stars reward", () => {
    expect(ADSGRAM_BLOCK_ID).toBe("64910");
    expect(AD_WATCH_REWARD_STARS).toBe(0.05);
    expect(AD_WATCH_DAILY_LIMIT).toBe(20);
    expect(YOUTUBE_TASK_REWARD_STARS).toBe(0.5);
    expect(SOCIAL_LINKS).toEqual({
      instagram: "https://instagram.com",
      tiktok: "https://tiktok.com",
    });
    expect(SOCIAL_TASKS.map((t) => ({ id: t.id, url: t.url, rewardStars: t.rewardStars, waitSeconds: t.waitSeconds }))).toEqual([
      { id: "instagram", url: SOCIAL_LINKS.instagram, rewardStars: 0.25, waitSeconds: 5 },
      { id: "tiktok", url: SOCIAL_LINKS.tiktok, rewardStars: 0.25, waitSeconds: 5 },
    ]);
  });

  it("keeps exact claim-once referral rewards", () => {
    expect(REFERRAL_MILESTONES.map(({ count, spins, xp, stars }) => ({ count, spins, xp, stars }))).toEqual([
      { count: 1, spins: 2, xp: 500, stars: 0 },
      { count: 3, spins: 5, xp: 2000, stars: 0 },
      { count: 5, spins: 0, xp: 0, stars: 10 },
      { count: 10, spins: 0, xp: 0, stars: 25 },
    ]);
  });

  it("prices 100 views or subscribers at 250 Stars or 5 USDT", () => {
    expect(AD_PACKAGE).toEqual({ size: 100, stars: 250, usdt: 5 });
  });

  it("configures USDT advertise packages, platforms, wallet, and +0.25 Stars sponsored reward", () => {
    expect(ADVERTISE_USDT_WALLET).toBe("TNLJc1jdcfEZiuH9zDAbeiftEY4mQHmnNp");
    expect(ADVERTISE_USDT_NETWORK).toBe("TRC20 Only");
    expect(SPONSORED_TASK_REWARD_STARS).toBe(0.25);
    expect(ADVERTISE_PLATFORMS.map((p) => p.id)).toEqual(["telegram", "youtube", "instagram", "tiktok"]);
    expect(ADVERTISE_PACKAGES.map(({ clicks, usdt }) => ({ clicks, usdt }))).toEqual([
      { clicks: 100, usdt: 2 },
      { clicks: 500, usdt: 8 },
      { clicks: 1000, usdt: 15 },
    ]);
    expect(getAdvertisePackage(500)?.usdt).toBe(8);
    expect(isValidPlatformUrl("telegram", "https://t.me/gamelevel")).toBe(true);
    expect(isValidPlatformUrl("youtube", "https://youtu.be/dQw4w9WgXcQ")).toBe(true);
    expect(isValidPlatformUrl("instagram", "https://www.instagram.com/gamelevel")).toBe(true);
    expect(isValidPlatformUrl("tiktok", "https://www.tiktok.com/@gamelevel")).toBe(true);
    expect(isValidPlatformUrl("telegram", "https://youtube.com/@wrong")).toBe(false);
    expect(isValidPlatformUrl("telegram", "javascript:alert(1)")).toBe(false);
  });

  it("keeps treasury-safe wheel Star payouts (0.10 / 0.25 Stars) at 5% total win rate", () => {
    expect(WHEEL).toEqual(["50 XP", "150 XP", "0.10 Stars", "0.25 Stars", "Try Again", "2x XP"]);
    let winners = 0;
    for (let roll = 0; roll < 10000; roll += 1) if ([2, 3].includes(wheelIndex(roll))) winners += 1;
    expect(winners).toBe(500);
  });
});
