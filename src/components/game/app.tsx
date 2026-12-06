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
  history: [],
} satisfies Awaited<ReturnType<typeof getState>>;

export function GameApp({ screen }: { screen: Screen }) {
  const [initData, setInitData] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [usdt, setUsdt] = useState<"vip" | "mega" | null>(null);
  const [txid, setTxid] = useState("");
  const [copied, setCopied] = useState(false);
  const [pendingXp, setPendingXp] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState("");

  const taps = useRef(0);
  const batch = useRef<{ id: string; count: number } | null>(null);
  const busy = useRef(false);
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

  const requests = useQuery({
    queryKey: ["admin", initData],
    queryFn: () => requestsFn({ data: { initData: initData ?? "" } }),
    enabled: Boolean(admin && state.data?.isAdmin),
    refetchInterval: 15000,
  });

  const s = state.data ?? guest;
  const refresh = () => qc.invalidateQueries({ queryKey: ["state"] });
  const requireTelegram = () => {
    if (!initData) {
      toast("Open GameLevel in Telegram to play");
      return false;
    }
    return true;
  };
  const error = (e: Error) => toast.error(e.message || "Please try again");

  const pool = useMutation({
    mutationFn: (join: boolean) =>
      poolFn({ data: { initData: initData ?? "", join } }),
    onSuccess: refresh,
    onError: error,
  });

  function invoice(link: string, success: string) {
    const wa = telegram();
    if (!wa?.openInvoice) {
      toast.error("Open in Telegram to pay with Stars");
      return;
    }
    wa.openInvoice(link, (status) => {
      if (status === "paid") {
        toast.success(success);
        void refresh();
        setTimeout(() => void refresh(), 1500);
      } else if (status === "failed") {
        toast.error("Payment failed. No reward has been granted.");
      }
    });
  }

  const gift = useMutation({
    mutationFn: (giftId: string) =>
      giftFn({ data: { initData: initData ?? "", giftId } }),
    onSuccess: (r) => {
      if ("error" in r) toast.error(r.error);
      else invoice(r.link, `Gift sent to ${r.recipient}`);
    },
    onError: error,
  });

  const purchase = useMutation({
    mutationFn: (product: "vip" | "spin") =>
      starsFn({ data: { initData: initData ?? "", product } }),
    onSuccess: (r) =>
      invoice(r.link, "Payment received. Your rewards are on the way."),
    onError: error,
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
      toast.success(`+${r.xp} XP claimed`);
      void refresh();
    },
    onError: error,
  });

  const submit = useMutation({
    mutationFn: (product: "vip" | "mega") =>
      usdtFn({ data: { initData: initData ?? "", product, txid } }),
    onSuccess: () => {
      toast.success("Payment submitted for review");
      setUsdt(null);
      setTxid("");
      void refresh();
    },
    onError: error,
  });

  const review = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) =>
      reviewFn({ data: { initData: initData ?? "", ...v } }),
    onSuccess: () => {
      toast.success("Request reviewed");
      void qc.invalidateQueries({ queryKey: ["admin"] });
      void refresh();
    },
    onError: error,
  });

  useEffect(() => {
    if (!initData) return;
    const timer = setInterval(async () => {
      if (busy.current || (!taps.current && !batch.current)) return;
      busy.current = true;
      if (!batch.current) {
        batch.current = { id: crypto.randomUUID(), count: taps.current };
        taps.current = 0;
      }
      const current = batch.current;
      try {
        await actionFn({
          data: {
            initData,
            id: current.id,
            action: "tap",
            count: current.count,
          },
        });
        batch.current = null;
        await qc.invalidateQueries({ queryKey: ["state"] });
        setPendingXp(taps.current);
      } catch {
        toast.error("XP sync interrupted. Retrying your saved taps.");
      } finally {
        busy.current = false;
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [initData, actionFn, qc]);

  function tap() {
    if (!requireTelegram() || !state.data || taps.current >= 90) return;
    taps.current += 1;
    setPendingXp((p) => p + 1);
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
    if (!requireTelegram() || spinning) return;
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
      const idx = r.index ?? 0;
      const target = 360 - (idx * 60 + 30);
      const next =
        rotation.current +
        1800 +
        ((target - (rotation.current % 360) + 360) % 360);
      const motion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const animation = wheelRef.current?.animate(
        [
          { transform: `rotate(${rotation.current}deg)` },
          { transform: `rotate(${next}deg)` },
        ],
        {
          duration: motion ? 0 : 4200,
          easing: "cubic-bezier(.12,.7,.15,1)",
          fill: "forwards",
        }
      );
      await animation?.finished;
      rotation.current = next;
      setWheelResult(r.label ?? "Spin complete");
      await refresh();
    } catch (e) {
      error(e instanceof Error ? e : new Error("Spin unavailable"));
    } finally {
      setSpinning(false);
    }
  }

  function invite() {
    if (!requireTelegram()) return;
    const url = `https://t.me/share/url?url=${encodeURIComponent(
      `https://t.me/GameLevel_bot?startapp=ref_${s.userId}`
    )}&text=${encodeURIComponent("Join me on GameLevel 💎")}`;
    const wa = telegram();
    if (wa?.openTelegramLink) wa.openTelegramLink(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  }

  function copyWallet() {
    navigator.clipboard.writeText(USDT_WALLET);
    setCopied(true);
    toast.success("Wallet address copied");
    setTimeout(() => setCopied(false), 2000);
  }

  const xp = s.xp + pendingXp * (s.vip || s.boosted ? 2 : 1);
  const level = levelOf(xp);
  const titles: Record<Screen, [string, string]> = {
    play: ["Your next level", "starts with a tap."],
    wheel: ["A little luck.", "A golden reward."],
    rewards: ["Show up.", "Level up."],
    store: ["Make every", "tap count."],
  };

  return (

  return (
    <main className="game-shell min-h-screen bg-slate-950 text-white pb-24">
      <Toaster />
      <header className="app-header flex items-center justify-between px-4 py-3 border-b border-white/10">
        <Link to="/" className="brand flex items-center gap-2 font-bold">
          <Gem className="w-5 h-5 text-cyan-400" />
          <span>GameLevel</span>
        </Link>
        <div className="flex items-center gap-2">
          {s.vip && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-300">
              <Crown className="w-3.5 h-3.5" /> VIP
            </span>
          )}
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
            Lvl {level} · {xp.toLocaleString()} XP
          </span>
          {s.isAdmin && (
            <button
              onClick={() => setAdmin((a) => !a)}
              className="rounded-lg bg-purple-600/30 p-1.5 text-purple-300 hover:bg-purple-600/50"
              title="Admin Panel"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {checked && !initData && (
        <div className="mx-4 mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          Preview Mode: Open inside Telegram (@GameLevel_bot) to save XP and send gifts.
        </div>
      )}

      <section className="px-4 pt-5 pb-3">
        <h1 className="text-2xl font-bold tracking-tight">
          {titles[screen][0]}{" "}
          <span className="text-cyan-400">{titles[screen][1]}</span>
        </h1>
      </section>

      {admin && s.isAdmin ? (
        <section className="px-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">USDT Payment Reviews</h2>
            <Button size="sm" variant="ghost" onClick={() => setAdmin(false)}>
              Close
            </Button>
          </div>
          {(requests.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-400">No pending requests.</p>
          ) : (
            (requests.data ?? []).map((req: any) => (
              <div
                key={req.id}
                className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2"
              >
                <div className="flex justify-between text-xs text-slate-300">
                  <span>User: {req.userId}</span>
                  <span className="uppercase font-bold text-amber-400">
                    {req.product}
                  </span>
                </div>
                <p className="break-all font-mono text-xs text-slate-400">
                  TXID: {req.txid}
                </p>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500"
                    onClick={() =>
                      review.mutate({ id: req.id, approve: true })
                    }
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="flex-1"
                    onClick={() =>
                      review.mutate({ id: req.id, approve: false })
                    }
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))
          )}
        </section>
      ) : (
        <>
          {screen === "play" && (
            <div className="px-4 space-y-6">
              <div className="flex flex-col items-center justify-center py-6">
                <button
                  ref={crystal}
                  onClick={tap}
                  className="relative flex h-48 w-48 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-600/30 via-blue-500/20 to-purple-500/30 border border-cyan-400/40 shadow-[0_0_50px_rgba(34,211,238,0.25)] active:scale-95 transition"
                >
                  <Gem className="h-24 w-24 text-cyan-300 drop-shadow-[0_0_15px_rgba(34,211,238,0.8)]" />
                </button>
                <p className="mt-4 text-xs text-slate-400">
                  {s.vip || s.boosted
                    ? "2x XP Multiplier Active ⚡"
                    : "Tap the crystal to earn XP"}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-cyan-400" /> Gift Pool
                    </h2>
                    <p className="text-xs text-slate-400">
                      {s.poolSize} active members in pool
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={s.inPool ? "secondary" : "default"}
                    disabled={pool.isPending}
                    onClick={() => {
                      if (requireTelegram()) pool.mutate(!s.inPool);
                    }}
                  >
                    {s.inPool ? "Leave Pool" : "Join Pool"}
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-300">
                  Send a Gift with Telegram Stars
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  {GIFTS.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (requireTelegram()) gift.mutate(item.id);
                      }}
                      className="flex flex-col items-start rounded-xl border border-white/10 bg-white/5 p-3 text-left hover:bg-white/10 transition"
                    >
                      <span className="text-2xl">{item.emoji}</span>
                      <span className="mt-1 font-medium text-sm">
                        {item.name}
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-xs text-amber-400">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        {item.stars} Stars
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {screen === "wheel" && (
            <div className="px-4 flex flex-col items-center space-y-6">
              <div className="relative mt-2 flex items-center justify-center">
                <div className="absolute -top-3 z-10 h-0 w-0 border-x-8 border-t-12 border-x-transparent border-t-amber-400" />
                <svg
                  ref={wheelRef}
                  viewBox="0 0 200 200"
                  className="h-64 w-64 rounded-full border-4 border-amber-400/50 shadow-xl"
                >
                  {WHEEL.map((slice, i) => {
                    const angle = i * 60;
                    const colors = [
                      "#0891b2",
                      "#4f46e5",
                      "#7c3aed",
                      "#db2777",
                      "#d97706",
                      "#059669",
                    ];
                    return (
                      <g key={i} transform={`rotate(${angle} 100 100)`}>
                        <path
                          d="M100,100 L100,0 A100,100 0 0,1 186.6,50 Z"
                          fill={colors[i % colors.length]}
                        />
                        <text
                          x="130"
                          y="45"
                          fill="#fff"
                          fontSize="9"
                          fontWeight="bold"
                          transform="rotate(30 130 45)"
                          textAnchor="middle"
                        >
                          {slice.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {wheelResult && (
                <div className="rounded-xl bg-amber-500/20 border border-amber-400/40 px-4 py-2 text-sm font-semibold text-amber-200">
                  🎉 {wheelResult}
                </div>
              )}

              <div className="w-full space-y-3">
                <Button
                  className="w-full h-12 text-base font-bold bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950"
                  disabled={spinning || (!s.freeSpin && s.paidSpins <= 0)}
                  onClick={spin}
                >
                  {spinning
                    ? "Spinning..."
                    : s.freeSpin
                    ? "Spin Free Daily Wheel"
                    : `Spin (${s.paidSpins} left)`}
                </Button>

                {!s.freeSpin && s.paidSpins <= 0 && (
                  <Button
                    variant="outline"
                    className="w-full border-amber-400/40 text-amber-300"
                    onClick={() => {
                      if (requireTelegram()) purchase.mutate("spin");
                    }}
                  >
                    <Star className="w-4 h-4 mr-2 fill-amber-400 text-amber-400" />
                    Buy Extra Spin ({STORE.spin.stars} Stars)
                  </Button>
                )}
              </div>
            </div>
          )}

          {screen === "rewards" && (
            <div className="px-4 space-y-5">
