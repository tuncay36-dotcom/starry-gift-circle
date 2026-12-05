import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Gift, Star, Users, Wallet, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { GIFTS, FEE_PERCENT, splitAmount } from "@/lib/gifts";
import { createGift, getState, setPool } from "@/lib/game.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GameLevel — Gift Pool" },
      { name: "description", content: "Join the gift pool, get matched with a random player and send gifts with Telegram Stars." },
      { property: "og:title", content: "GameLevel — Gift Pool" },
      { property: "og:description", content: "Send Telegram Stars gifts to random players." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type TgWebApp = {
  initData: string;
  ready: () => void;
  expand: () => void;
  openInvoice: (url: string, cb: (status: string) => void) => void;
  HapticFeedback?: { notificationOccurred: (t: string) => void };
};
function webApp(): TgWebApp | undefined {
  return (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp;
}

function Index() {
  const [initData, setInitData] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const wa = webApp();
    if (wa?.initData) {
      wa.ready();
      wa.expand();
      setInitData(wa.initData);
    }
    setChecked(true);
  }, []);

  return (
    <main className="min-h-screen bg-background bg-hero text-foreground">
      <Toaster />
      <div className="mx-auto max-w-md px-4 pb-10 pt-6">
        <header className="mb-6 flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl bg-gold shadow-glow">
            <Gift className="size-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold leading-none">GameLevel</h1>
            <p className="text-sm text-muted-foreground">Gift pool · powered by Telegram Stars</p>
          </div>
        </header>
        {!checked ? null : initData ? <Game initData={initData} /> : <OpenInTelegram />}
      </div>
    </main>
  );
}

function OpenInTelegram() {
  return (
    <div className="rounded-3xl border border-border bg-card p-6 text-center">
      <Sparkles className="mx-auto mb-3 size-10 text-primary" />
      <h2 className="font-display text-xl font-semibold">Open GameLevel in Telegram</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        This is a Telegram Mini App. Open it from the GameLevel bot to join the gift pool and send gifts with Stars.
      </p>
    </div>
  );
}

function Game({ initData }: { initData: string }) {
  const qc = useQueryClient();
  const fetchState = useServerFn(getState);
  const pool = useServerFn(setPool);
  const create = useServerFn(createGift);
  const state = useQuery({ queryKey: ["state"], queryFn: () => fetchState({ data: { initData } }), refetchInterval: 8000 });

  const poolMut = useMutation({
    mutationFn: (join: boolean) => pool({ data: { initData, join } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["state"] }),
  });
  const giftMut = useMutation({
    mutationFn: (giftId: string) => create({ data: { initData, giftId } }),
    onSuccess: (res) => {
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      webApp()?.openInvoice(res.link, (status) => {
        if (status === "paid") {
          webApp()?.HapticFeedback?.notificationOccurred("success");
          toast.success(`Gift sent to ${res.recipient}! 🎉`);
          setTimeout(() => qc.invalidateQueries({ queryKey: ["state"] }), 1500);
        } else if (status === "failed") toast.error("Payment failed");
      });
    },
    onError: () => toast.error("Something went wrong. Try again."),
  });

  if (state.isPending) return <p className="text-center text-muted-foreground">Loading…</p>;
  if (state.isError || !state.data) return <p className="text-center text-destructive">Couldn't load your account.</p>;
  const s = state.data;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Stat icon={<Star className="size-4" />} label="Your Stars" value={s.balance} highlight />
        <Stat icon={<Users className="size-4" />} label="In pool" value={s.poolSize} />
      </div>

      <section className="rounded-3xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold">Gift pool</h2>
            <p className="text-sm text-muted-foreground">
              {s.inPool ? "You're in! Players can now gift you." : "Join to receive gifts from other players."}
            </p>
          </div>
          <Button
            className="shrink-0"
            variant={s.inPool ? "secondary" : "default"}
            disabled={poolMut.isPending}
            onClick={() => poolMut.mutate(!s.inPool)}
          >
            {s.inPool ? "Leave" : "Join pool"}
          </Button>
        </div>
      </section>

      <section>
        <h2 className="mb-1 font-display text-lg font-semibold">Send a gift</h2>
        <p className="mb-3 text-xs text-muted-foreground">
          A random player from the pool receives it. {100 - FEE_PERCENT}% goes to them, {FEE_PERCENT}% to the Admin Wallet.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {GIFTS.map((g) => (
            <button
              key={g.id}
              disabled={giftMut.isPending}
              onClick={() => giftMut.mutate(g.id)}
              className="rounded-2xl border border-border bg-card p-4 text-left transition active:scale-95 disabled:opacity-50"
            >
              <div className="text-3xl">{g.emoji}</div>
              <div className="mt-2 font-display font-semibold">{g.name}</div>
              <div className="flex items-center gap-1 text-sm text-primary">
                <Star className="size-3.5 fill-current" /> {g.stars}
              </div>
              <div className="text-xs text-muted-foreground">They get {splitAmount(g.stars).net}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="flex items-center gap-3 rounded-2xl border border-border bg-secondary p-4">
        <Wallet className="size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 text-sm">Admin Wallet</div>
        <div className="flex items-center gap-1 font-semibold"><Star className="size-4 fill-current text-primary" />{s.adminWallet}</div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold">Activity</h2>
        {s.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">No gifts yet. Send the first one!</p>
        ) : (
          <ul className="space-y-2">
            {s.history.map((h) => {
              const g = GIFTS.find((x) => x.id === h.giftType);
              return (
                <li key={h.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card p-3">
                  <span className="text-2xl">{g?.emoji ?? "🎁"}</span>
                  <span className="truncate text-sm">{h.sent ? `You sent ${g?.name} to ${h.other}` : `${h.other} sent you ${g?.name}`}</span>
                  <span className={h.sent ? "text-sm text-muted-foreground" : "text-sm font-semibold text-primary"}>
                    {h.sent ? "−" : "+"}{h.amount}⭐
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ icon, label, value, highlight }: { icon: ReactNode; label: string; value: number; highlight?: boolean }) {
  return (
    <div className={highlight ? "rounded-2xl bg-gold p-4 text-primary-foreground shadow-glow" : "rounded-2xl border border-border bg-card p-4"}>
      <div className="flex items-center gap-1.5 text-xs opacity-80">{icon}{label}</div>
      <div className="mt-1 font-display text-3xl font-bold">{value}</div>
    </div>
  );
}
