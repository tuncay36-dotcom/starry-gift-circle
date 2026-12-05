import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GIFTS, splitAmount } from "./gifts";

const auth = z.object({ initData: z.string().min(1) });

async function ctx(initData: string) {
  const { verifyInitData } = await import("./telegram.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const user = verifyInitData(initData);
  await supabaseAdmin.from("players").upsert(
    { telegram_id: user.id, first_name: user.first_name, username: user.username ?? null },
    { onConflict: "telegram_id" },
  );
  return { user, db: supabaseAdmin };
}

export const getState = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.parse(d))
  .handler(async ({ data }) => {
    const { user, db } = await ctx(data.initData);
    const [{ data: me }, { count: poolSize }, { data: wallet }, { data: gifts }] = await Promise.all([
      db.from("players").select("balance,in_pool,first_name").eq("telegram_id", user.id).single(),
      db.from("players").select("telegram_id", { count: "exact", head: true }).eq("in_pool", true),
      db.from("admin_wallet").select("balance").eq("id", 1).single(),
      db
        .from("gifts")
        .select("id,sender_id,recipient_id,gift_type,amount,net,created_at")
        .eq("status", "paid")
        .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    const ids = [...new Set((gifts ?? []).flatMap((g) => [g.sender_id, g.recipient_id]))];
    const { data: names } = ids.length
      ? await db.from("players").select("telegram_id,first_name").in("telegram_id", ids)
      : { data: [] };
    const nameOf = (id: number) => names?.find((n) => n.telegram_id === id)?.first_name ?? "Player";
    return {
      name: me?.first_name ?? user.first_name,
      balance: me?.balance ?? 0,
      inPool: me?.in_pool ?? false,
      poolSize: poolSize ?? 0,
      adminWallet: wallet?.balance ?? 0,
      history: (gifts ?? []).map((g) => ({
        id: g.id,
        sent: g.sender_id === user.id,
        other: nameOf(g.sender_id === user.id ? g.recipient_id : g.sender_id),
        giftType: g.gift_type,
        amount: g.sender_id === user.id ? g.amount : g.net,
        createdAt: g.created_at,
      })),
    };
  });

export const setPool = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ join: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { user, db } = await ctx(data.initData);
    await db
      .from("players")
      .update({ in_pool: data.join, joined_pool_at: data.join ? new Date().toISOString() : null })
      .eq("telegram_id", user.id);
    return { ok: true };
  });

export const createGift = createServerFn({ method: "POST" })
  .inputValidator((d) => auth.extend({ giftId: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const gift = GIFTS.find((g) => g.id === data.giftId);
    if (!gift) throw new Error("Unknown gift");
    const { user, db } = await ctx(data.initData);
    const { data: pool } = await db
      .from("players")
      .select("telegram_id,first_name")
      .eq("in_pool", true)
      .neq("telegram_id", user.id)
      .limit(500);
    if (!pool?.length) return { error: "No one else is in the pool yet. Invite friends!" as const };
    const recipient = pool[Math.floor(Math.random() * pool.length)];
    if (!recipient) return { error: "No recipient available" as const };
    const { fee, net } = splitAmount(gift.stars);
    const { data: row, error } = await db
      .from("gifts")
      .insert({ sender_id: user.id, recipient_id: recipient.telegram_id, gift_type: gift.id, amount: gift.stars, fee, net })
      .select("id")
      .single();
    if (error || !row) throw new Error("Could not create gift");
    const { tg } = await import("./telegram.server");
    const link = await tg<string>("createInvoiceLink", {
      title: `${gift.emoji} ${gift.name} gift`,
      description: `Send a ${gift.name} to ${recipient.first_name} on GameLevel`,
      payload: row.id,
      currency: "XTR",
      prices: [{ label: gift.name, amount: gift.stars }],
    });
    return { link, recipient: recipient.first_name };
  });
