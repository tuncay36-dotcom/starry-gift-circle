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

  const canAdmin = Boolean(admin ? state.data?.isAdmin : false);

  const requests = useQuery({
    queryKey: ["admin", initData],
    queryFn: () => requestsFn({ data: { initData: initData ?? "" } }),
    enabled: canAdmin,
    refetchInterval: 15000,
  });

  const s = state.data ?? guest;
  const refresh = () => qc.invalidateQueries({ queryKey: ["state"] });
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

  useEffect(() => {
    if (!initData) return;
    const t = setInterval(async () => {
      if (busy.current) return;
      if (!taps.current) {
        if (!batch.current) return;
      }
      busy.current = true;
      if (!batch.current) {
        batch.current = { id: crypto.randomUUID(), count: taps.current };
        taps.current = 0;
      }
      const cur = batch.current;
      try {
        await actionFn({
          data: {
            initData,
            id: cur.id,
            action: "tap",
            count: cur.count,
          },
        });
        batch.current = null;
        await qc.invalidateQueries({ queryKey: ["state"] });
        setPendingXp(taps.current);
      } catch {
        toast.error("Sync interrupted.");
      } finally {
        busy.current = false;
      }
    }, 3000);
    return () => clearInterval(t);
  }, [initData, actionFn, qc]);

  function tap() {
    if (!reqTg()) return;
    if (!state.data) return;
    if (taps.current >= 90) return;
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
  const xp = s.xp + pendingXp * mult;
  const level = levelOf(xp);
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
    <main className="game-shell min-h-screen bg-slate-950 text-white pb-24">
      <Toaster />
      <header className="app-header flex items-center justify-between px-4 py-3 border-b border-white/10">
        <Link to="/" className="brand flex items-center gap-2 font-bold">
          <Gem className="w-5 h-5 text-cyan-400" />
          <span>GameLevel</span>
        </Link>
        <div className="flex items-center gap-2">
          {s.vip ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs text-amber-300">
              <Crown className="w-3.5 h-3.5" /> VIP
            </span>
          <nav className="fixed bottom-0 inset-x-0 z-50 flex items-center justify-around border-t border-white/10 bg-slate-950 py-2.5">
