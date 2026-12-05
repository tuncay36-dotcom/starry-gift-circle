import { createFileRoute } from "@tanstack/react-router";

type Update = {
  pre_checkout_query?: { id: string; invoice_payload: string };
  message?: {
    chat: { id: number };
    text?: string;
    successful_payment?: { invoice_payload: string; telegram_payment_charge_id: string };
  };
};

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { webhookSecret, safeEqual, tg } = await import("@/lib/telegram.server");
        const got = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
        if (!safeEqual(got, webhookSecret())) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const update = (await request.json()) as Update;

        if (update.pre_checkout_query) {
          const q = update.pre_checkout_query;
          const { data } = await supabaseAdmin.from("gifts").select("status").eq("id", q.invoice_payload).maybeSingle();
          const ok = data?.status === "pending";
          await tg("answerPreCheckoutQuery", ok ? { pre_checkout_query_id: q.id, ok } : { pre_checkout_query_id: q.id, ok, error_message: "This gift is no longer available." });
          return Response.json({ ok: true });
        }
        const pay = update.message?.successful_payment;
        if (pay) {
          await supabaseAdmin.rpc("settle_gift", { _gift_id: pay.invoice_payload, _charge_id: pay.telegram_payment_charge_id });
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
