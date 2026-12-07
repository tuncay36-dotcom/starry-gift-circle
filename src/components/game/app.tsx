import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  Gem,
  Star,
  Users,
  Crown,
  Gift,
  RotateCw,
  Trophy,
  Copy,
  Check,
  X,
  ShieldCheck,
  Zap,
  Send,
  Wallet,
  Flame,
} from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { GIFTS } from "@/lib/gifts";
import { STORE, USDT_WALLET, WHEEL, levelOf } from "@/lib/economy";
import { createGift, getState, setPool } from "@/lib/game.functions";
import { TransactionHistory } from "./transaction-history";
import { useTapProgress } from "./use-tap-progress";
import {
  adminRequests,
  gameAction,
  purchaseStars,
  reviewUsdt,
  submitUsdt,
} from "@/lib/rewards.functions";

export type Screen = "play" | "wheel" | "rewards" | "store";

type WebApp = {
  initData: string;
  ready: () => void;
  expand: () => void;
  openInvoice: (url: string, cb: (s: string) => void) => void;
  openTelegramLink?: (url: string) => void;
  HapticFeedback?: { impactOccurred: (s: string) => void };
};

function telegram() {
  return (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram
    ?.WebApp;
}

const guest = {
  userId: 0,
  name: "Player",
  balance: 0,
  inPool: false,
  poolSize: 0,
  adminWallet: 0,
  xp: 0,
  level: 1,
  vip: false,
  boosted: false,
  freeSpin: true,
  paidSpins: 0,
  checkedIn: false,
  streak: 0,
  referrals: 0,
  isAdmin: false,
  leaders: [],
  requests: [],
  purchases: [],
  history: [],
} satisfies Awaited<ReturnType<typeof getState>>;

export function GameApp({ screen }: { screen: Screen }) {
  const [initData, setInitData] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [usdt, setUsdt] = useState<"vip" | "mega" | null>(null);
  const [txid, setTxid] = useState("");
  const [copied, setCopied] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState("");

  const wheelRef = useRef<SVGSVGElement>(null);
  const rotation = useRef(0);
  const crystal = useRef<HTMLButtonElement>(null);

  const qc = useQueryClient();
  const fetchState = useServerFn(getState);
  const poolFn = useServerFn(setPool);
  const giftFn = useServerFn(createGift);
  const actionFn = useServerFn(gameAction);
  const starsFn = useServerFn(purchaseStars);
  const usdtFn = useServerFn(submitUsdt);
  const requestsFn = useServerFn(adminRequests);
  const reviewFn = useServerFn(reviewUsdt);

  useEffect(() => {
    const wa = telegram();
    if (wa?.initData) {
      wa.ready();
      wa.expand();
      setInitData(wa.initData);
    }
    setChecked(true);
  }, []);

  const state = useQuery({
    queryKey: ["state", initData],
    queryFn: () => fetchState({ data: { initData: initData ?? "" } }),
    enabled: Boolean(initData),
    refetchInterval: 8000,
    retry: 1,
  });

  const canAdmin = Boolean(admin ? state.data?.isAdmin : false);

  const requests = useQuery({
    queryKey: ["admin", initData],
    queryFn: () => requestsFn({ data: { initData: initData ?? "" } }),
    enabled: canAdmin,
    refetchInterval: 15000,
  });

  const s = state.data ?? guest;
  const refresh = () => qc.invalidateQueries({ queryKey: ["state"] });
  const progress = useTapProgress({
    userId: initData ? s.userId : 0,
    send: (batch) => actionFn({ data: { initData: initData ?? "", action: "tap", ...batch } }),
    onSaved: refresh,
    onError: () => toast.error("Progress save interrupted. Retrying…"),
  });
  const reqTg = () => {
    if (!initData) {
      toast("Open GameLevel in Telegram to play");
      return false;
    }
    return true;
  };
  const err = (e: Error) => toast.error(e.message || "Please try again");

  const pool = useMutation({
    mutationFn: (join: boolean) =>
      poolFn({ data: { initData: initData ?? "", join } }),
    onSuccess: refresh,
    onError: err,
  });

  function invoice(link: string, ok: string) {
    const wa = telegram();
    if (!wa?.openInvoice) {
      toast.error("Open in Telegram to pay with Stars");
      return;
    }
    wa.openInvoice(link, (st) => {
      if (st === "paid") {
        toast.success(ok);
        void refresh();
        setTimeout(() => void refresh(), 1500);
      } else if (st === "failed") {
        toast.error("Payment failed.");
      }
    });
  }

  const gift = useMutation({
    mutationFn: (giftId: string) =>
      giftFn({ data: { initData: initData ?? "", giftId } }),
    onSuccess: (r) => {
      if ("error" in r) toast.error(r.error);
      else invoice(r.link, "Gift sent to " + r.recipient);
    },
    onError: err,
  });

  const purchase = useMutation({
    mutationFn: (product: "vip" | "spin") =>
      starsFn({ data: { initData: initData ?? "", product } }),
    onSuccess: (r) => invoice(r.link, "Payment received."),
    onError: err,
  });

  const checkin = useMutation({
    mutationFn: () =>
      actionFn({
        data: {
          initData: initData ?? "",
          id: crypto.randomUUID(),
          action: "checkin",
        },
      }),
    onSuccess: (r) => {
      toast.success("+" + r.xp + " XP claimed");
      void refresh();
    },
    onError: err,
  });

  const submit = useMutation({
    mutationFn: (product: "vip" | "mega") =>
      usdtFn({ data: { initData: initData ?? "", product, txid } }),
    onSuccess: () => {
      toast.success("Submitted for review");
      setUsdt(null);
      setTxid("");
      void refresh();
    },
    onError: err,
  });

  const review = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) =>
      reviewFn({ data: { initData: initData ?? "", ...v } }),
    onSuccess: () => {
      toast.success("Reviewed");
      void qc.invalidateQueries({ queryKey: ["admin"] });
      void refresh();
    },
    onError: err,
  });

  function tap() {
    if (!reqTg()) return;
    if (!state.data) return;
    if (!progress.add()) return;
    telegram()?.HapticFeedback?.impactOccurred("light");
    crystal.current?.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(.94)" },
        { transform: "scale(1)" },
      ],
      { duration: 220 }
    );
  }

  async function spin() {
    if (!reqTg()) return;
    if (spinning) return;
    setSpinning(true);
    setWheelResult("");
    try {
      const r = await actionFn({
        data: {
          initData: initData ?? "",
          id: crypto.randomUUID(),
          action: "spin",
        },
      });
      const target = 360 - ((r.index ?? 0) * 60 + 30);
      const next =
        rotation.current +
        1800 +
        ((target - (rotation.current % 360) + 360) % 360);
      const motion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const anim = wheelRef.current?.animate(
        [
          { transform: "rotate(" + rotation.current + "deg)" },
          { transform: "rotate(" + next + "deg)" },
        ],
        {
          duration: motion ? 0 : 4200,
          easing: "cubic-bezier(.12,.7,.15,1)",
          fill: "forwards",
        }
      );
      await anim?.finished;
      rotation.current = next;
      setWheelResult(r.label ?? "Spin complete");
      await refresh();
    } catch (e) {
      err(e instanceof Error ? e : new Error("Spin unavailable"));
    } finally {
      setSpinning(false);
    }
  }

  function invite() {
    if (!reqTg()) return;
    const share = "https://t.me_" + s.userId;
    const url =
      "https://t.me" +
      encodeURIComponent(share) +
      "&text=" +
      encodeURIComponent("Join me on GameLevel 💎");
    const wa = telegram();
    if (wa?.openTelegramLink) wa.openTelegramLink(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  }

  const mult = s.vip ? 2 : s.boosted ? 2 : 1;
  const xp = s.xp + progress.pending * mult;
  const level = progress.pending ? levelOf(xp).level : s.level;
  const titles: Record<Screen, [string, string]> = {
    play: ["Your next level", "starts with a tap."],
    wheel: ["A little luck.", "A golden reward."],
    rewards: ["Show up.", "Level up."],
    store: ["Make every", "tap count."],
  };
  const noSpins = !s.freeSpin ? s.paidSpins <= 0 : false;
  const colors = [
    "#0891b2",
    "#4f46e5",
    "#7c3aed",
    "#db2777",
    "#d97706",
    "#059669",
  ];
  const reqList = requests.data ?? [];

    return (
    <main className="min-h-screen bg-slate-950 text-white pb-24">
      <Toaster />
      <header className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <Link to="/" className="flex items-center gap-2 font-bold">
          <Gem className="w-5 h-5 text-cyan-400" />
          <span>GameLevel</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
            Lvl {level} · {xp.toLocaleString()} XP
          </span>
          {s.isAdmin ? (
            <button onClick={() => setAdmin((a) => !a)} className="rounded-lg bg-purple-600/30 p-1.5 text-purple-300">
              <ShieldCheck className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </header>

      <section className="px-4 pt-5 pb-3">
        <h1 className="text-2xl font-bold">
          {titles[screen][0]} <span className="text-cyan-400">{titles[screen][1]}</span>
        </h1>
      </section>

      {initData && state.isPending ? <p role="status" className="px-4 py-2 text-sm text-muted-foreground">Loading saved progress…</p> : null}
      {state.isError ? <div role="alert" className="flex items-center justify-between gap-3 px-4 py-2 text-sm text-destructive"><span>Could not load saved progress.</span><Button size="sm" variant="outline" onClick={() => void state.refetch()}>Retry</Button></div> : null}
      {state.data ? <div className="flex flex-wrap justify-between gap-2 px-4 pb-4 text-xs text-muted-foreground"><span>{s.name}</span><span>{s.balance.toLocaleString()} Stars · {s.paidSpins} spin tickets</span></div> : null}

      {canAdmin ? (
        <section className="px-4 space-y-3">
          <div className="flex justify-between">
            <h2 className="font-semibold">USDT Reviews</h2>
            <Button size="sm" variant="ghost" onClick={() => setAdmin(false)}>Close</Button>
          </div>
          {reqList.map((r: any) => (
            <div key={r.id} className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span>User: {r.userId}</span>
                <span className="text-amber-400 font-bold">{r.product}</span>
              </div>
              <p className="break-all font-mono text-slate-400">{r.txid}</p>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1 bg-emerald-600" onClick={() => review.mutate({ id: r.id, approve: true })}>Approve</Button>
                <Button size="sm" variant="destructive" className="flex-1" onClick={() => review.mutate({ id: r.id, approve: false })}>Reject</Button>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {!canAdmin && screen === "play" ? (
        <div className="px-4 space-y-5">
          <div className="flex flex-col items-center py-5">
            <button ref={crystal} onClick={tap} className="flex h-44 w-44 items-center justify-center rounded-full bg-cyan-500/20 border border-cyan-400/40 shadow-lg active:scale-95 transition">
              <Gem className="h-20 w-20 text-cyan-300" />
            </button>
            <p className="mt-3 text-xs text-slate-400">{mult === 2 ? "2x XP Active ⚡" : "Tap the crystal to earn XP"}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex items-center justify-between">
            <div>
              <h2 className="font-semibold flex items-center gap-1.5"><Users className="w-4 h-4 text-cyan-400" /> Gift Pool</h2>
              <p className="text-xs text-slate-400">{s.poolSize} members</p>
            </div>
            <Button size="sm" variant={s.inPool ? "secondary" : "default"} disabled={pool.isPending} onClick={() => { if (reqTg()) pool.mutate(!s.inPool); }}>
              {s.inPool ? "Leave" : "Join"}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {GIFTS.map((g) => (
              <button key={g.id} onClick={() => { if (reqTg()) gift.mutate(g.id); }} className="flex flex-col items-start rounded-xl border border-white/10 bg-white/5 p-3 text-left">
                <span className="text-2xl">{g.emoji}</span>
                <span className="mt-1 font-medium text-sm">{g.name}</span>
                <span className="mt-1 inline-flex items-center gap-1 text-xs text-amber-400"><Star className="w-3.5 h-3.5 fill-amber-400" /> {g.stars}</span>
              </button>
            ))}
          </div>
          <TransactionHistory title="Gift history" rows={s.history.map((g) => ({ id: g.id, label: `${g.sent ? "To" : "From"} ${g.other}`, detail: `${GIFTS.find((gift) => gift.id === g.giftType)?.name ?? g.giftType} · ${g.amount} Stars`, status: g.status, createdAt: g.paidAt ?? g.createdAt, received: !g.sent }))} />
        </div>
      ) : null}

      {!canAdmin && screen === "wheel" ? (
        <div className="px-4 flex flex-col items-center space-y-5">
          <svg ref={wheelRef} viewBox="0 0 200 200" className="h-60 w-60 rounded-full border-4 border-amber-400/50">
            {WHEEL.map((sl, i) => (
              <g key={i} transform={"rotate(" + i * 60 + " 100 100)"}>
                <path d="M100,100 L100,0 A100,100 0 0,1 186.6,50 Z" fill={colors[i % 6]} />
                <text x="130" y="45" fill="#fff" fontSize="9" fontWeight="bold" transform="rotate(30 130 45)" textAnchor="middle">{sl}</text>
              </g>
            ))}
          </svg>
          {wheelResult ? <div className="rounded-xl bg-amber-500/20 px-4 py-2 text-sm text-amber-200">🎉 {wheelResult}</div> : null}
          <Button className="w-full h-11 font-bold bg-amber-500 text-slate-950" disabled={spinning ? true : noSpins} onClick={spin}>
            {spinning ? "Spinning..." : s.freeSpin ? "Spin Free Wheel" : "Spin (" + s.paidSpins + ")"}
          </Button>
          {noSpins ? (
            <Button variant="outline" className="w-full border-amber-400/40 text-amber-300" onClick={() => { if (reqTg()) purchase.mutate("spin"); }}>
              <Star className="w-4 h-4 mr-1 fill-amber-400" /> Buy Spin ({STORE.spin.stars} Stars)
            </Button>
          ) : null}
          <TransactionHistory title="Payment history" rows={[
            ...s.requests.map((r) => ({ id: r.id, label: `${r.product === "vip" ? "VIP Pass" : "Mega Pack"} · ${STORE[r.product === "vip" ? "vip" : "mega"].usdt} USDT`, detail: r.txid, status: r.status, createdAt: r.created_at, received: false })),
            ...s.purchases.map((p) => ({ id: p.id, label: `${p.product === "vip" ? "VIP Pass" : "Wheel spin"} · ${p.amount} Stars`, detail: "Telegram Stars", status: p.status, createdAt: p.created_at, received: false })),
          ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))} />
        </div>
      ) : null}

      {!canAdmin && screen === "rewards" ? (
        <div className="px-4 space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex items-center justify-between">
            <div>
              <div className="font-semibold flex items-center gap-1.5"><Flame className="w-4 h-4 text-orange-400" /> Daily Check-In</div>
              <p className="text-xs text-slate-400">Streak: {s.streak} days</p>
            </div>
            <Button size="sm" disabled={s.checkedIn ? true : checkin.isPending} onClick={() => { if (reqTg()) checkin.mutate(); }}>
              {s.checkedIn ? "Claimed" : "Claim"}
            </Button>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold">Invite Friends</h3>
              <p className="text-xs text-slate-400">{s.referrals} joined</p>
            </div>
            <Button size="sm" variant="secondary" onClick={invite}><Send className="w-3.5 h-3.5 mr-1" /> Share</Button>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 divide-y divide-white/10">
            {s.leaders.map((l: any, i: number) => (
              <div key={l.userId ?? i} className="flex justify-between px-4 py-2.5 text-sm">
                <span>#{i + 1} {l.name || "Player"}</span>
                <span className="font-mono text-xs text-cyan-400">{l.xp.toLocaleString()} XP</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {!canAdmin && screen === "store" ? (
        <div className="px-4 space-y-4">
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 space-y-3">
            <div className="flex justify-between">
              <h3 className="font-bold text-amber-300 flex items-center gap-1.5"><Crown className="w-5 h-5" /> VIP Pass</h3>
              <span className="text-xs text-amber-200">2x XP</span>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1 bg-amber-500 text-slate-950" disabled={s.vip} onClick={() => { if (reqTg()) purchase.mutate("vip"); }}>
                <Star className="w-4 h-4 mr-1 fill-slate-950" /> {s.vip ? "Active" : STORE.vip.stars + " Stars"}
              </Button>
              {!s.vip ? <Button variant="outline" onClick={() => setUsdt("vip")}><Wallet className="w-4 h-4 mr-1" /> USDT</Button> : null}
            </div>
          </div>
          <div className="rounded-2xl border border-cyan-400/30 bg-white/5 p-4 space-y-3">
            <div className="flex justify-between">
              <h3 className="font-bold text-cyan-300 flex items-center gap-1.5"><Zap className="w-5 h-5" /> Mega Pack</h3>
              <span className="text-xs text-slate-300">VIP + Spins</span>
            </div>
            <Button variant="secondary" className="w-full" onClick={() => setUsdt("mega")}><Wallet className="w-4 h-4 mr-1" /> Pay with USDT</Button>
          </div>
          {usdt ? (
            <div className="rounded-2xl border border-white/20 bg-slate-900 p-4 space-y-3">
              <div className="flex justify-between">
                <h4 className="font-semibold text-sm uppercase">USDT ({usdt})</h4>
                <button onClick={() => setUsdt(null)}><X className="w-4 h-4" /></button>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-black/40 p-2 text-xs font-mono">
                <span className="truncate mr-2">{USDT_WALLET}</span>
                <button onClick={() => { navigator.clipboard.writeText(USDT_WALLET); setCopied(true); toast.success("Copied"); setTimeout(() => setCopied(false), 2000); }} className="text-cyan-400">
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <input value={txid} onChange={(e) => setTxid(e.target.value)} placeholder="Paste TXID" className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white" />
              <Button className="w-full" disabled={!txid.trim() ? true : submit.isPending} onClick={() => { if (reqTg() && usdt) submit.mutate(usdt); }}>Submit</Button>
            </div>
          ) : null}
        </div>
      ) : null}
      <nav aria-label="Game navigation" className="fixed bottom-0 inset-x-0 z-50 flex justify-around border-t border-border bg-background py-2.5 text-xs">
        <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "text-primary font-semibold" }} inactiveProps={{ className: "text-muted-foreground" }}>Home</Link>
        <Link to="/wheel" activeProps={{ className: "text-primary font-semibold" }} inactiveProps={{ className: "text-muted-foreground" }}>Wheel</Link>
        <Link to="/rewards" activeProps={{ className: "text-primary font-semibold" }} inactiveProps={{ className: "text-muted-foreground" }}>Rewards</Link>
        <Link to="/store" activeProps={{ className: "text-primary font-semibold" }} inactiveProps={{ className: "text-muted-foreground" }}>Store</Link>
      </nav>
    </main>
  );
}


    
