import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { STORE } from "./economy";

const auth = z.object({ initData: z.string().min(1).max(16000) });
export const gameAction = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ id: z.string().uuid(), action: z.enum(["tap", "spin", "checkin"]), count: z.number().int().min(0).max(90).default(0) }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { randomInt } = await import("node:crypto");
    const { data: result, error } = await db.rpc("game_action", { _player: user.id, _id: data.id, _action: data.action, _count: data.count, _roll: data.action === "spin" ? randomInt(10000) : 0 });
    if (error) throw new Error(error.message);
    return result as { action: string; xp: number; index?: number; label?: string };
  });

export const purchaseStars = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ product: z.enum(["vip", "spin"]) }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { tg } = await import("./telegram.server");
    const amount = STORE[data.product].stars;
    const { data: purchase, error } = await db.from("star_purchases").insert({ player_id: user.id, product: data.product, amount }).select("id").single();
    if (error || !purchase) throw new Error("Could not create purchase");
    const title = data.product === "vip" ? "GameLevel VIP Pass" : "GameLevel Lucky Wheel spin";
    const link = await tg<string>("createInvoiceLink", { title, description: data.product === "vip" ? "Lifetime 2x tap XP and 1,000 bonus XP" : "One extra Lucky Wheel spin", payload: `purchase:${purchase.id}`, currency: "XTR", prices: [{ label: title, amount }] });
    return { link };
  });

export const submitUsdt = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ product: z.enum(["vip", "mega"]), txid: z.string().trim().regex(/^[a-fA-F0-9]{64}$/, "Enter a 64-character transaction ID") }).parse(d))
  .handler(async ({ data }) => {
    const { gameContext } = await import("./game.server");
    const { user, db } = await gameContext(data.initData);
    const { error } = await db.from("usdt_requests").insert({ player_id: user.id, product: data.product, txid: data.txid.toLowerCase() });
    if (error) throw new Error(error.code === "23505" ? "This transaction ID has already been submitted" : "Could not submit payment");
    return { ok: true };
  });

export const adminRequests = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { db } = await adminContext(data.initData);
    const { data: rows, error } = await db.from("usdt_requests").select("id,player_id,product,txid,created_at").eq("status", "pending").order("created_at").limit(100);
    if (error) throw new Error("Could not load requests");
    return rows;
  });

export const reviewUsdt = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ id: z.string().uuid(), approve: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { adminContext } = await import("./game.server");
    const { user, db } = await adminContext(data.initData);
    const { data: result, error } = await db.rpc("review_usdt", { _admin: user.id, _id: data.id, _approve: data.approve });
    if (error) throw new Error("Could not review request");
    return { ok: result };
  });