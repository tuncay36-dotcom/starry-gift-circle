import { describe, expect, it } from "vitest";
import { splitAmount, GIFTS } from "@/lib/gifts";

describe("gift split", () => {
  it("sends 5% to admin wallet and 95% to recipient", () => {
    expect(splitAmount(100)).toEqual({ fee: 5, net: 95 });
    expect(splitAmount(500)).toEqual({ fee: 25, net: 475 });
  });
  it("never loses stars", () => {
    for (const g of GIFTS) {
      const { fee, net } = splitAmount(g.stars);
      expect(fee + net).toBe(g.stars);
    }
  });
});
