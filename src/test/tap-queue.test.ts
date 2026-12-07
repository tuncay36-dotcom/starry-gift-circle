import { describe, expect, it } from "vitest";
import { TapQueue } from "@/lib/tap-queue";

function storage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}

describe("persistent Telegram tap progress", () => {
  it("restores unsent progress across sessions for the same Telegram ID", async () => {
    const disk = storage();
    const original = new TapQueue(disk, "telegram:101");
    original.add(); original.add();
    const reopened = new TapQueue(disk, "telegram:101");
    expect(reopened.pending).toBe(2);
    const sent: number[] = [];
    await reopened.flush(async (batch) => { sent.push(batch.count); });
    expect(sent).toEqual([2]);
    expect(new TapQueue(disk, "telegram:101").pending).toBe(0);
  });

  it("retries an interrupted save with its original action ID to avoid duplicate XP", async () => {
    const disk = storage();
    const original = new TapQueue(disk, "telegram:101");
    original.add();
    let firstId = "";
    await expect(original.flush(async (batch) => { firstId = batch.id; throw new Error("offline"); })).rejects.toThrow("offline");
    const reopened = new TapQueue(disk, "telegram:101");
    let retryId = "";
    await reopened.flush(async (batch) => { retryId = batch.id; });
    expect(retryId).toBe(firstId);
    expect(retryId).not.toBe("");
  });

  it("does not restore another Telegram user's pending progress", () => {
    const disk = storage();
    new TapQueue(disk, "telegram:101").add();
    expect(new TapQueue(disk, "telegram:202").pending).toBe(0);
  });

  it("keeps taps made during a save in a separate batch", async () => {
    const queue = new TapQueue(storage(), "telegram:101");
    queue.add();
    await queue.flush(async (batch) => { expect(batch.count).toBe(1); queue.add(); });
    expect(queue.pending).toBe(1);
    await queue.flush(async (batch) => { expect(batch.count).toBe(1); });
    expect(queue.pending).toBe(0);
  });
});