import { describe, expect, it } from "vitest";
import { AD_PACKAGE, REFERRAL_MILESTONES, STORE, WITHDRAW_MINIMUM, levelOf, usdtEquivalent, wheelIndex } from "@/lib/economy";

describe("GameLevel upgraded economy", () => {
  it("charges exactly 1 Star or 0.05 USDT for VIP", () => {
    expect(STORE.vip).toMatchObject({ stars: 1, usdt: 0.05 });
  });

  it("charges 50 Stars or 1 USDT for Mega with 15 spins and 10,000 XP", () => {
    expect(STORE.mega).toMatchObject({ stars: 50, usdt: 1, spins: 15, xp: 10000 });
  });

  it("starts level 2 at 1,000 XP and scales later thresholds by 1.5x", () => {
    expect(levelOf(999).level).toBe(1);
    expect(levelOf(1000).level).toBe(2);
    expect(levelOf(2499).level).toBe(2);
    expect(levelOf(2500).level).toBe(3);
    expect(levelOf(5125).level).toBe(4);
  });

  it("requires VIP withdrawal minimum of 100 Stars or 2 USDT equivalent", () => {
    expect(WITHDRAW_MINIMUM).toBe(100);
    expect(usdtEquivalent(WITHDRAW_MINIMUM)).toBe(2);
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

  it("keeps total wheel Star wins at exactly 5%", () => {
    let winners = 0;
    for (let roll = 0; roll < 10000; roll += 1) if ([2, 3].includes(wheelIndex(roll))) winners += 1;
    expect(winners).toBe(500);
  });
});
