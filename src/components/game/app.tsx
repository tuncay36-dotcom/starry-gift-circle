import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Crown, Gem, Home, RotateCw, Sparkles, Store, Trophy, Zap } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import {
  addHistory, loadLocalState, saveLocalState,
  type LocalGameState,
} from "@/lib/local-engine";
import { RewardsHub, type RewardTab } from "./rewards-hub";

export type Screen = "play" | "wheel" | "rewards" | "store";

const WHEEL_PRIZES = [
  { label: "+0.10 Stars", stars: 0.1, xp: 0 },
  { label: "+50 XP", stars: 0, xp: 50 },
  { label: "+0.25 Stars", stars: 0.25, xp: 0 },
  { label: "+100 XP", stars: 0, xp: 100 },
  { label: "+0.50 Stars", stars: 0.5, xp: 0 },
  { label: "+200 XP", stars: 0, xp: 200 },
];

export function GameApp({
  screen, rewardTab = "referrals",
}: {
  screen: Screen;
  rewardTab?: RewardTab;
}) {
  const [s, setS] = useState<LocalGameState>(() => loadLocalState());
  const [spinning, setSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState("");
  const [particles, setParticles] = useState<{ id: number; drift: number; value: number }[]>([]);
  const wheelRef = useRef<HTMLDivElement>(null);
  const rotation = useRef(0);
  const crystal = useRef<HTMLButtonElement>(null);
  const particleId = useRef(0);

  const refresh = () => { setS(loadLocalState()); };

  useEffect(() => {
    const wa = (window as unknown as { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void } } }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    setS(loadLocalState());
  }, []);

  const mult = s.permanentBoost ? 3 : s.vip || s.boosted ? 2 : 1;

  function tap() {
    const next = loadLocalState();
    next.xp += mult;
    if (next.xp % 100 === 0) next.balance = Number((next.balance + 0.01).toFixed(2));
    saveLocalState(next);
    setS(next);

    crystal.current?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(.93)" }, { transform: "scale(1)" }],
      { duration: 180 }
    );
    const id = ++particleId.current;
    const drift = Math.round(Math.random() * 80 - 40);
    setParticles((items) => [...items.slice(-6), { id, drift, value: mult }]);
    window.setTimeout(() => {
      setParticles((items) => items.filter((item) => item.id !== id));
    }, 800);
  }

  function spin() {
    if (spinning) return;
    const current = loadLocalState();
    if (!current.freeSpin && current.paidSpins <= 0) {
      toast.error("No spins left! Get more in Store.");
      return;
    }
    setSpinning(true);
    setWheelResult("");

    const index = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const prize = WHEEL_PRIZES[index];
    const target = 360 - (index * 60 + 30);
    const nextDeg = rotation.current + 1440 + ((target - (rotation.current % 360) + 360) % 360);
    rotation.current = nextDeg;

    if (wheelRef.current) {
      wheelRef.current.style.transition = "transform 3s cubic-bezier(0.2, 0.8, 0.2, 1)";
      wheelRef.current.style.transform = `rotate(${nextDeg}deg)`;
    }

    window.setTimeout(() => {
      const updated = loadLocalState();
      if (updated.freeSpin) updated.freeSpin = false;
      else if (updated.paidSpins > 0) updated.paidSpins -= 1;

      if (prize.stars > 0) {
        updated.balance = Number((updated.balance + prize.stars).toFixed(2));
        addHistory(updated, `Wheel: ${prize.label}`, prize.stars);
      }
      if (prize.xp > 0) updated.xp += prize.xp;

      saveLocalState(updated);
      setS(updated);
      setWheelResult(prize.label);
      setSpinning(false);
      toast.success(`You won ${prize.label}!`);
    }, 3100);
  }

  function buyItem(type: "vip" | "boost" | "spin", cost: number) {
    const current = loadLocalState();
    if (current.balance < cost) {
      toast.error(`Need ${cost} Stars! Complete tasks to earn.`);
      return;
    }
    current.balance = Number((current.balance - cost).toFixed(2));
    if (type === "vip") {
      current.vip = true;
      addHistory(current, "Activated VIP (2x)", -cost);
      toast.success("VIP 2x Boost activated!");
    } else if (type === "boost") {
      current.permanentBoost = true;
      addHistory(current, "Activated Permanent 3x", -cost);
      toast.success("Permanent 3x Boost activated!");
    } else {
      current.paidSpins += 1;
      addHistory(current, "Bought +1 Wheel Spin", -cost);
      toast.success("+1 Wheel Spin added!");
    }
    saveLocalState(current);
    setS(current);
  }
  const levelProgress = s.xp % 1000;

  return (
    <div className="min-h-screen bg-[#090d16] text-white">
      <Toaster position="top-center" />

      <div className="mx-auto max-w-md px-4 pt-4">
        <header className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Gem className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold leading-tight">GameLevel</div>
              <div className="text-xs text-amber-400 font-semibold">{s.balance.toFixed(2)} Stars</div>
            </div>
          </div>

          <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">
            Lvl {s.level} · {s.xp} XP
          </div>
        </header>

        {screen === "play" && (
          <div className="space-y-5 pb-24">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
                ⚡ SEASON 01 · NEON ARENA
              </div>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
                Tap. Charge. Level up.
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Build your streak and grow your Stars balance.
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-transparent p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-amber-400">
                  <Crown className="h-4 w-4" /> Weekly VIP Pool
                </div>
                <span className="text-xs text-slate-400">Active</span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-white">
                {s.balance.toFixed(2)} Stars
              </div>
              <div className="mt-1 text-xs text-slate-400">
                Tap multiplier: <span className="text-cyan-400 font-semibold">{mult}x XP</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>Level {s.level}</span>
                <span className="text-slate-400">{levelProgress} / 1,000 XP</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500 transition-all duration-200"
                  style={{ width: `${(levelProgress / 1000) * 100}%` }}
                />
              </div>
            </div>

            <div className="relative flex justify-center py-6">
              <button
                ref={crystal}
                onClick={tap}
                className="relative flex h-44 w-44 items-center justify-center rounded-full border-2 border-cyan-400/40 bg-gradient-to-b from-cyan-500/20 to-slate-900 shadow-[0_0_50px_rgba(34,211,238,0.2)] active:scale-95"
              >
                <Gem className="h-20 w-20 text-cyan-400" />
              </button>

              {particles.map((p) => (
                <span
                  key={p.id}
                  style={{ transform: `translateX(${p.drift}px)` }}
                  className="pointer-events-none absolute top-4 animate-bounce text-lg font-extrabold text-cyan-300"
                >
                  +{p.value} XP
                </span>
              ))}
            </div>
          </div>
        )}

        {screen === "wheel" && (
          <div className="space-y-5 pb-24 text-center">
            <h2 className="text-2xl font-bold">Lucky Wheel</h2>
            <p className="text-xs text-slate-400">
              Spins available: {s.freeSpin ? "1 Free Spin" : `${s.paidSpins} Spins`}
            </p>

            <div className="relative mx-auto flex h-60 w-60 items-center justify-center">
              <div className="absolute -top-2 z-10 text-amber-400 font-bold text-xl">▼</div>
              <div
                ref={wheelRef}
                className="flex h-56 w-56 items-center justify-center rounded-full border-4 border-amber-400/50 bg-gradient-to-tr from-fuchsia-600/30 via-slate-900 to-cyan-500/30 shadow-xl"
              >
                <Sparkles className="h-12 w-12 text-amber-400" />
              </div>
            </div>

            {wheelResult && (
              <div className="rounded-xl bg-emerald-500/20 py-2 text-sm font-bold text-emerald-300">
                Won: {wheelResult}
              </div>
            )}

            <Button
              onClick={spin}
              disabled={spinning}
              className="w-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold py-5"
            >
              <RotateCw className={`mr-2 h-4 w-4 ${spinning ? "animate-spin" : ""}`} />
              {spinning ? "Spinning..." : "Spin Now"}
            </Button>
          </div>
        )}

        {screen === "rewards" && (
          <RewardsHub state={s} refresh={refresh} initialTab={rewardTab} />
        )}

        {screen === "store" && (
          <div className="space-y-3 pb-24">
            <h2 className="text-xl font-bold">Stars Store</h2>

            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4">
              <div>
                <div className="font-bold flex items-center gap-1.5">
                  <RotateCw className="h-4 w-4 text-cyan-400" /> +1 Wheel Spin
                </div>
                <div className="text-xs text-slate-400">Spin to win up to 0.50 Stars</div>
              </div>
              <Button onClick={() => buyItem("spin", 0.2)} size="sm" className="bg-amber-400 text-slate-950 font-bold">
                0.20 Stars
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4">
              <div>
                <div className="font-bold flex items-center gap-1.5">
                  <Crown className="h-4 w-4 text-amber-400" /> VIP 2x Multiplier
                </div>
                <div className="text-xs text-slate-400">Earn 2x XP on every tap</div>
              </div>
              <Button onClick={() => buyItem("vip", 2)} disabled={s.vip} size="sm" className="bg-amber-400 text-slate-950 font-bold">
                {s.vip ? "Active" : "2.00 Stars"}
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4">
              <div>
                <div className="font-bold flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-fuchsia-400" /> Permanent 3x Boost
                </div>
                <div className="text-xs text-slate-400">Maximum tap speed & XP</div>
              </div>
              <Button onClick={() => buyItem("boost", 5)} disabled={s.permanentBoost} size="sm" className="bg-amber-400 text-slate-950 font-bold">
                {s.permanentBoost ? "Active" : "5.00 Stars"}
              </Button>
            </div>
          </div>
        )}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 border-t border-white/10 bg-[#090d16]/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4 py-2">
          <Link to="/" className={`flex flex-col items-center gap-1 text-xs ${screen === "play" ? "text-cyan-400 font-bold" : "text-slate-400"}`}>
            <Home className="h-5 w-5" /> Home
          </Link>
          <Link to="/wheel" className={`flex flex-col items-center gap-1 text-xs ${screen === "wheel" ? "text-cyan-400 font-bold" : "text-slate-400"}`}>
            <RotateCw className="h-5 w-5" /> Wheel
          </Link>
          <Link to="/rewards" search={{ tab: "tasks" }} className={`flex flex-col items-center gap-1 text-xs ${screen === "rewards" ? "text-cyan-400 font-bold" : "text-slate-400"}`}>
            <Trophy className="h-5 w-5" /> Rewards
          </Link>
          <Link to="/store" className={`flex flex-col items-center gap-1 text-xs ${screen === "store" ? "text-cyan-400 font-bold" : "text-slate-400"}`}>
            <Store className="h-5 w-5" /> Store
          </Link>
        </div>
      </nav>
    </div>
  );
}
