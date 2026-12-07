import { z } from "zod";

const savedQueue = z.object({
  queued: z.number().int().min(0).max(90),
  batch: z.object({ id: z.string().uuid(), count: z.number().int().min(1).max(90) }).nullable(),
});
type Batch = NonNullable<z.infer<typeof savedQueue>["batch"]>;

/** An untrusted retry buffer, not a source of player progress or identity. */
export class TapQueue {
  private queued = 0;
  private batch: Batch | null = null;
  private busy = false;

  constructor(private storage: Pick<Storage, "getItem" | "setItem">, private key: string) {
    try {
      const saved = savedQueue.safeParse(JSON.parse(storage.getItem(key) ?? "null"));
      if (saved.success) { this.queued = saved.data.queued; this.batch = saved.data.batch; }
    } catch { /* Storage can be unavailable in private browsing. */ }
  }

  get pending() { return this.queued + (this.batch?.count ?? 0); }

  add() {
    if (this.queued >= 90) return false;
    this.queued += 1;
    this.save();
    return true;
  }

  private save() {
    try { this.storage.setItem(this.key, JSON.stringify({ queued: this.queued, batch: this.batch })); }
    catch { /* Network sync remains available even without storage. */ }
  }

  async flush(send: (batch: Batch) => Promise<unknown>) {
    if (this.busy || (!this.batch && !this.queued)) return;
    this.busy = true;
    if (!this.batch) {
      this.batch = { id: crypto.randomUUID(), count: this.queued };
      this.queued = 0;
      this.save();
    }
    try {
      await send(this.batch);
      this.batch = null;
      this.save();
    } finally { this.busy = false; }
  }
}