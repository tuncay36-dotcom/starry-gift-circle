import { describe, expect, it } from "vitest";
import { splitAmount, GIFTS } from "@/lib/gifts";

describe("gift split", () => {
  it("sends 15% to admin wallet and 85% to recipient", () => {
    expect(splitAmount(100)).toEqual({ fee: 15, net: 85 });
    expect(splitAmount(500)).toEqual({ fee: 75, net: 425 });
  });
  it("never loses stars", () => {
    for (const g of GIFTS) {
      const { fee, net } = splitAmount(g.stars);
      expect(fee + net).toBe(g.stars);
    }
  });
});
