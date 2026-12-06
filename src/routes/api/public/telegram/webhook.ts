import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const paymentFields = { invoice_payload: z.string().max(128), currency: z.string().max(3), total_amount: z.number().int().positive() };
const updateSchema = z.object({
  pre_checkout_query: z.object({ id: z.string().max(128), from: z.object({ id: z.number().int() }), ...paymentFields }).optional(),
  message: z.object({ chat: z.object({ id: z.number().int() }), from: z.object({ id: z.number().int() }).optional(), text: z.string().max(4096).optional(), successful_payment: z.object({ ...paymentFields, telegram_payment_charge_id: z.string().max(256) }).optional() }).optional(),
});

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { webhookSecret, safeEqual, tg } = await import("@/lib/telegram.server");
        const got = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
        if (!safeEqual(got, webhookSecret())) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const parsed = updateSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Invalid update", { status: 400 });
        const update = parsed.data;

        async function validInvoice(payload: string, payer: number, currency: string, amount: number) {
          const purchase = payload.startsWith("purchase:");
          const id = purchase ? payload.slice(9) : payload;
          if (!z.string().uuid().safeParse(id).success) return false;
          const result = purchase
            ? await supabaseAdmin.from("star_purchases").select("status,player_id,amount").eq("id", id).maybeSingle()
            : await supabaseAdmin.from("gifts").select("status,sender_id,amount").eq("id", id).maybeSingle();
          if (result.error) throw new Error("Could not validate payment");
          const row = result.data;
          return Boolean(row && ("player_id" in row ? row.player_id : row.sender_id) === payer && row.amount === amount && currency === "XTR");
        }

        if (update.pre_checkout_query) {
          const q = update.pre_checkout_query;
          const ok = await validInvoice(q.invoice_payload, q.from.id, q.currency, q.total_amount);
          await tg("answerPreCheckoutQuery", ok ? { pre_checkout_query_id: q.id, ok } : { pre_checkout_query_id: q.id, ok, error_message: "This gift is no longer available." });
          return Response.json({ ok: true });
        }
        const pay = update.message?.successful_payment;
        if (pay) {
          if (!update.message?.from || !await validInvoice(pay.invoice_payload, update.message.from.id, pay.currency, pay.total_amount)) return new Response("Invalid payment", { status: 400 });
          const result = pay.invoice_payload.startsWith("purchase:")
            ? await supabaseAdmin.rpc("settle_star_purchase", { _id: pay.invoice_payload.slice(9), _charge: pay.telegram_payment_charge_id })
            : await supabaseAdmin.rpc("settle_gift", { _gift_id: pay.invoice_payload, _charge_id: pay.telegram_payment_charge_id });
          if (result.error) return new Response("Settlement failed", { status: 500 });
          return Response.json({ ok: true });
        }
        if (update.message?.text?.startsWith("/start")) {
          await tg("sendMessage", { chat_id: update.message.chat.id, text: "Welcome to GameLevel 🎁 Open the app to join the gift pool!" }).catch(() => null);
        }
        return Response.json({ ok: true });
      },
    },
  },
});
