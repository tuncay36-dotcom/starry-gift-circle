import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Crown, Flame, Gem, Gift, Home, RotateCw, ShieldCheck, Star, Store, Trophy, Users, Wallet, X, Youtube, Zap } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { GIFTS } from "@/lib/gifts";
import { STORE, USDT_WALLET, WHEEL, formatStars, levelOf } from "@/lib/economy";
import { createGift, getState, setPool } from "@/lib/game.functions";
import { gameAction, purchaseStars, submitUsdt } from "@/lib/rewards.functions";
import { TransactionHistory } from "./transaction-history";
import { useTapProgress } from "./use-tap-progress";
import { RewardsHub, type RewardTab } from "./rewards-hub";
import { AdminHub } from "./admin-hub";

export type Screen = "play" | "wheel" | "rewards" | "store";
type WebApp = {
  initData: string;
  ready: () => void;
  expand: () => void;
  openInvoice: (url: string, cb: (status: string) => void) => void;
  openTelegramLink?: (url: string) => void;
  HapticFeedback?: { impactOccurred: (style: string) => void };
};

function telegram() {
  return (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp;
}

let telegramScriptPromise: Promise<void> | null = null;
function loadTelegramScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (telegram()) return Promise.resolve();
  if (!telegramScriptPromise) {
    telegramScriptPromise = new Promise<void>((resolve) => {
      const script = document.createElement("script");
      script.src = "https://telegram.org/js/telegram-web-app.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => resolve();
      document.head.appendChild(script);
    });
  }
  return telegramScriptPromise;
}

const guest = {
  userId: 0, name: "Player", balance: 0, inPool: false, poolSize: 0,
  xp: 0, level: 1, vip: false, boosted: false, permanentBoost: false,
  freeSpin: true, vipSpin: false, paidSpins: 0, checkedIn: false, streak: 0,
  adsWatchedToday: 0, completedSocialTasks: [],
  referrals: 0, totalReferrals: 0, claimedMilestones: [], poolMultiplier: 1,
  weeklyPool: 0, weeklyEndsAt: "", isAdmin: false, leaders: [], requests: [],
  purchases: [], history: [], tasks: [], sponsoredTasks: [], withdrawals: [], campaigns: [],
} satisfies Awaited<ReturnType<typeof getState>>;

function useCountdown(endsAt: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (!endsAt || now === null) return "--:--:--";
  const seconds = Math.max(0, Math.floor((new Date(endsAt).getTime() - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;
}

export function GameApp({ screen, rewardTab = "referrals" }: { screen: Screen; rewardTab?: RewardTab }) {
  const [initData, setInitData] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [usdt, setUsdt] = useState<"vip" | "mega" | null>(null);
  const [txid, setTxid] = useState("");
  const [copied, setCopied] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [wheelResult, setWheelResult] = useState("");
  const [particles, setParticles] = useState<{ id: number; drift: number; value: number }[]>([]);
  const wheelRef = useRef<SVGSVGElement>(null);
  const rotation = useRef(0);
  const crystal = useRef<HTMLButtonElement>(null);
  const particleId = useRef(0);

  const qc = useQueryClient();
  const fetchState = useServerFn(getState);
  const poolFn = useServerFn(setPool);
  const giftFn = useServerFn(createGift);
  const actionFn = useServerFn(gameAction);
  const starsFn = useServerFn(purchaseStars);
  const usdtFn = useServerFn(submitUsdt);

  useEffect(() => {
    let cancelled = false;
    void loadTelegramScript().then(() => {
      if (cancelled) return;
      const wa = telegram();
      if (wa?.initData) {
        wa.ready();
        wa.expand();
        setInitData(wa.initData);
      }
      setChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const state = useQuery({
    queryKey: ["state", initData],
    queryFn: () => fetchState({ data: { initData: initData ?? "" } }),
    enabled: Boolean(initData),
    refetchInterval: 8000,
    retry: 1,
  });
  const s = state.data ?? guest;
  const refresh = () => qc.invalidateQueries({ queryKey: ["state"] });
  const canAdmin = Boolean(admin && initData && s.isAdmin);
  const progress = useTapProgress({
    userId: initData ? s.userId : 0,
    send: (batch) => actionFn({ data: { initData: initData ?? "", action: "tap", ...batch } }),
    onSaved: refresh,
    onError: (error) => toast.error(`Progress not saved: ${error.message}. Your taps are still queued.`),
  });
  const requireTelegram = () => {
    if (!initData) { toast("Open GameLevel in Telegram to play"); return false; }
    return true;
  };
  const error = (e: Error) => toast.error(e.message || "Please try again");

  const pool = useMutation({
    mutationFn: (join: boolean) => poolFn({ data: { initData: initData ?? "", join } }),
    onSuccess: refresh,
    onError: error,
  });

  function invoice(link: string, success: string) {
    const wa = telegram();
    if (!wa?.openInvoice) { toast.error("Open in Telegram to pay with Stars"); return; }
    wa.openInvoice(link, (status) => {
      if (status === "paid") {
        toast.success(success);
        void refresh();
        window.setTimeout(() => void refresh(), 1500);
      } else if (status === "failed") toast.error("Payment failed");
    });
  }

  const gift = useMutation({
    mutationFn: (giftId: string) => giftFn({ data: { initData: initData ?? "", giftId } }),
    onSuccess: (result) => {
      if ("error" in result) toast.error(result.error);
      else invoice(result.link, `Gift sent to ${result.recipient}`);
    },
    onError: error,
  });
  const purchase = useMutation({
    mutationFn: (product: "vip" | "mega" | "spin") => starsFn({ data: { initData: initData ?? "", product } }),
    onSuccess: (result) => invoice(result.link, "Payment received"),
    onError: error,
  });
  const submit = useMutation({
    mutationFn: (product: "vip" | "mega") => usdtFn({ data: { initData: initData ?? "", product, txid } }),
    onSuccess: () => {
      toast.success("USDT payment submitted for review");
      setUsdt(null);
      setTxid("");
      void refresh();
    },
    onError: error,
  });

  const mult = s.permanentBoost ? 3 : s.vip || s.boosted ? 2 : 1;
  function tap() {
    if (!requireTelegram() || !state.data || !progress.add()) return;
    telegram()?.HapticFeedback?.impactOccurred("light");
    crystal.current?.animate([{ transform: "scale(1)" }, { transform: "scale(.94)" }, { transform: "scale(1)" }], { duration: 220 });
    const id = ++particleId.current;
    const drift = Math.round(Math.random() * 100 - 50);
    setParticles((items) => [...items.slice(-7), { id, drift, value: mult }]);
    window.setTimeout(() => setParticles((items) => items.filter((item) => item.id !== id)), 900);
  }

  async function spin() {
    if (!requireTelegram() || spinning) return;
    setSpinning(true);
    setWheelResult("");
    try {
      const result = await actionFn({ data: { initData: initData ?? "", id: crypto.randomUUID(), action: "spin" } });
      const target = 360 - ((result.index ?? 0) * 60 + 30);
      const next = rotation.current + 1800 + ((target - (rotation.current % 360) + 360) % 360);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const animation = wheelRef.current?.animate([{ transform: `rotate(${rotation.current}deg)` }, { transform: `rotate(${next}deg)` }], { duration: reduced ? 0 : 4200, easing: "cubic-bezier(.12,.7,.15,1)", fill: "forwards" });
      await animation?.finished;
      rotation.current = next;
      setWheelResult(result.label ?? "Spin complete");
      await refresh();
    } catch (e) { error(e instanceof Error ? e : new Error("Spin unavailable")); }
    finally { setSpinning(false); }
  }

  const xp = s.xp + progress.pending * mult;
  const level = levelOf(xp);
  const countdown = useCountdown(s.weeklyEndsAt);
  const noSpins = !s.freeSpin && !s.vipSpin && s.paidSpins <= 0;
  const titles: Record<Screen, [string, string, string]> = {
    play: ["Tap. Charge.", "Level up.", "Build your streak and grow the weekly pool."],
    wheel: ["A little luck.", "A golden reward.", "Free daily spins, with an extra spin for VIP."],
    rewards: ["Show up.", "Level up.", "Invite friends, complete tasks and withdraw rewards."],
    store: ["Make every", "tap count.", "Simple prices. Instant Stars delivery after payment."],
  };

  return (
    <main className="game-shell">
      <Toaster />
      <header className="app-header">
        <Link to="/" className="brand"><span className="brand-mark"><Gem /></span><span>GameLevel</span></Link>
        <div className="header-actions">
          <span className="level-pill">Lvl {level.level} · {xp.toLocaleString("en-US")} XP</span>
          {s.isAdmin ? <button className="admin-toggle" aria-label="Toggle admin review center" onClick={() => setAdmin((value) => !value)}><ShieldCheck /></button> : null}
        </div>
      </header>

      {initData && state.isPending ? <p role="status" className="loading-copy">Loading saved progress…</p> : null}
      {state.isError ? <div role="alert" className="error-banner"><span>Could not load saved progress.</span><Button size="sm" variant="outline" onClick={() => void state.refetch()}>Retry</Button></div> : null}

      {canAdmin && initData ? <AdminHub initData={initData} onClose={() => setAdmin(false)} /> : <>
        <div className="content-wrap">
          <section className="screen-heading"><span className="eyebrow"><Zap /> Season 01 · Neon arena</span><h1>{titles[screen][0]} <span>{titles[screen][1]}</span></h1><p>{titles[screen][2]}</p></section>
          {state.data ? <div className="player-line"><strong>{s.name}{s.vip ? " · VIP" : ""}</strong><span>{formatStars(s.balance)} Stars · {s.paidSpins} tickets</span></div> : null}

          {screen === "play" ? <div className="screen-stack">
            <section className="neon-card weekly-card"><div><span className="card-kicker"><Crown /> Weekly VIP Pool</span><h2 className="pool-value">{formatStars(s.weeklyPool)} Stars</h2><p>40% of weekly Stars revenue · Your share {s.poolMultiplier}x</p></div><div className="pool-countdown"><strong>{countdown}</strong><small>until reset</small></div></section>
            <div className="xp-block"><div className="xp-label"><strong>Level {level.level}</strong><span>{level.progress.toLocaleString("en-US")} / {level.required.toLocaleString("en-US")} XP</span></div><progress className="xp-progress" value={level.progress} max={level.required} /></div>
            <section className="crystal-scene">
              {particles.map((particle) => <span key={particle.id} className="xp-particle" style={{ "--drift": `${particle.drift}px` } as CSSProperties}>+{particle.value} XP</span>)}
              <button ref={crystal} className="crystal-button" aria-label={`Tap crystal to earn ${mult} XP`} onClick={tap}><Gem /></button>
              <strong className="tap-caption">{mult}x XP active · Tap the crystal</strong>
              <span className="sync-status">{progress.pending ? `${progress.pending} ${progress.pending === 1 ? "tap" : "taps"} saving…` : "Progress synced securely"}</span>
            </section>
            <div className="quick-grid">
              <Link to="/store" className="neon-card quick-card"><Crown /><strong>{STORE.vip.stars} Stars VIP</strong><small>2x XP + daily spin</small></Link>
              <Link to="/rewards" search={{ tab: "tasks" }} className="neon-card quick-card"><Youtube /><strong>Tasks &amp; Ads</strong><small>Watch ads &amp; earn Stars</small></Link>
            </div>
            <section className="neon-card pool-card"><div><h2><Users /> Gift Pool</h2><p>{s.poolSize} members · Random recipient matching</p></div><Button variant={s.inPool ? "secondary" : "default"} disabled={pool.isPending} onClick={() => { if (requireTelegram()) pool.mutate(!s.inPool); }}>{s.inPool ? "Leave" : "Join pool"}</Button></section>
            <div className="section-title"><h2><Gift /> Send a gift</h2><span>85% to recipient</span></div>
            <div className="gift-grid">{GIFTS.map((item) => <button className="gift-item" key={item.id} disabled={gift.isPending} onClick={() => { if (requireTelegram()) gift.mutate(item.id); }}><span className="gift-emoji">{item.emoji}</span><strong>{item.name}</strong><span className="gift-price"><Star />{item.stars} Stars</span></button>)}</div>
            <TransactionHistory title="Gift history" rows={s.history.map((row) => ({ id: row.id, label: `${row.sent ? "To" : "From"} ${row.other}`, detail: `${GIFTS.find((item) => item.id === row.giftType)?.name ?? row.giftType} · ${row.amount} Stars`, status: row.status, createdAt: row.paidAt ?? row.createdAt, received: !row.sent }))} />
          </div> : null}

          {screen === "wheel" ? <div className="screen-stack">
            <div className="wheel-scene"><span className="wheel-pointer" /><svg ref={wheelRef} viewBox="0 0 200 200" className="lucky-wheel"><circle cx="100" cy="100" r="98" className="wheel-rim" />{WHEEL.map((label, index) => <g key={label} transform={`rotate(${index * 60} 100 100)`}><path d="M100,100 L100,2 A98,98 0 0,1 184.87,51 Z" className={index % 2 ? "slice-dark" : "slice-gold"} /><text x="137" y="49" className="wheel-label-light" transform="rotate(30 137 49)" textAnchor="middle">{label}</text></g>)}</svg></div>
            <div className="wheel-result">{wheelResult ? `🎉 ${wheelResult}` : noSpins ? "No spins left — get another below" : "Your next reward is one spin away"}</div>
            <Button className="gold-button" disabled={spinning || noSpins} onClick={() => void spin()}><RotateCw />{spinning ? "Spinning…" : s.freeSpin ? "Spin free wheel" : s.vipSpin ? "Spin daily VIP wheel" : `Spin · ${s.paidSpins} tickets`}</Button>
            {noSpins ? <Button className="neon-button" disabled={purchase.isPending} onClick={() => { if (requireTelegram()) purchase.mutate("spin"); }}><Star />Buy 1 spin · {STORE.spin.stars} Stars</Button> : null}
            <TransactionHistory title="Payment history" rows={[...s.requests.map((row) => ({ id: row.id, label: `${row.product === "vip" ? "VIP Pass" : "Mega Pack"} · ${STORE[row.product === "vip" ? "vip" : "mega"].usdt} USDT`, detail: row.txid, status: row.status, createdAt: row.created_at, received: false })), ...s.purchases.map((row) => ({ id: row.id, label: `${row.product === "vip" ? "VIP Pass" : row.product === "mega" ? "Mega Pack" : "Wheel spin"} · ${row.amount} Stars`, detail: "Telegram Stars", status: row.status, createdAt: row.created_at, received: false }))].sort((a, b) => b.createdAt.localeCompare(a.createdAt))} />
          </div> : null}

          {screen === "rewards" ? <RewardsHub key={rewardTab} state={s} initData={initData ?? ""} refresh={refresh} initialTab={rewardTab} /> : null}

          {screen === "store" ? <div className="screen-stack">
            <section className="neon-card store-card vip"><div className="store-card-head"><div><span className="card-kicker"><Crown /> Most popular</span><h2>VIP Pass</h2></div><div className="store-price">{STORE.vip.stars} Stars<small>or {STORE.vip.usdt} USDT</small></div></div><ul className="benefit-list"><li><Check />2x XP on every tap</li><li><Check />1 extra daily wheel spin</li><li><Check />Weekly VIP reward pool access</li><li><Check />Withdrawals unlocked</li></ul><div className="store-actions"><Button className="gold-button" disabled={s.vip || purchase.isPending} onClick={() => { if (requireTelegram()) purchase.mutate("vip"); }}><Star />{s.vip ? "VIP active" : `${STORE.vip.stars} Stars`}</Button>{!s.vip ? <Button variant="outline" className="outline-payment" onClick={() => setUsdt("vip")}><Wallet />{STORE.vip.usdt} USDT</Button> : null}</div></section>
            <section className="neon-card store-card"><div className="store-card-head"><div><span className="card-kicker"><Zap /> Power bundle</span><h2>Mega Pack</h2></div><div className="store-price">{STORE.mega.stars} Stars<small>or {STORE.mega.usdt} USDT</small></div></div><ul className="benefit-list"><li><Check />VIP Pass included</li><li><Check />{STORE.mega.spins} Spin Tickets</li><li><Check />{STORE.mega.xp.toLocaleString("en-US")} XP</li></ul><div className="store-actions"><Button className="neon-button" disabled={purchase.isPending} onClick={() => { if (requireTelegram()) purchase.mutate("mega"); }}><Star />{STORE.mega.stars} Stars</Button><Button variant="outline" className="outline-payment" onClick={() => setUsdt("mega")}><Wallet />{STORE.mega.usdt} USDT</Button></div></section>
            <TransactionHistory title="Payment history" rows={[...s.requests.map((row) => ({ id: row.id, label: `${row.product === "vip" ? "VIP Pass" : "Mega Pack"} · ${STORE[row.product === "vip" ? "vip" : "mega"].usdt} USDT`, detail: row.txid, status: row.status, createdAt: row.created_at, received: false })), ...s.purchases.map((row) => ({ id: row.id, label: `${row.product === "vip" ? "VIP Pass" : row.product === "mega" ? "Mega Pack" : "Wheel spin"} · ${row.amount} Stars`, detail: "Telegram Stars", status: row.status, createdAt: row.created_at, received: false }))].sort((a, b) => b.createdAt.localeCompare(a.createdAt))} />
          </div> : null}
        </div>
      </>}

      {checked && !initData ? <p className="loading-copy">Open through Telegram to load your saved player profile.</p> : null}
      <nav aria-label="Game navigation" className="bottom-nav">
        <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "nav-item active" }} inactiveProps={{ className: "nav-item" }}><Home />Home</Link>
        <Link to="/wheel" activeProps={{ className: "nav-item active" }} inactiveProps={{ className: "nav-item" }}><RotateCw />Wheel</Link>
        <Link to="/rewards" search={{ tab: "referrals" }} activeProps={{ className: "nav-item active" }} inactiveProps={{ className: "nav-item" }}><Trophy />Rewards</Link>
        <Link to="/store" activeProps={{ className: "nav-item active" }} inactiveProps={{ className: "nav-item" }}><Store />Store</Link>
      </nav>

      {usdt ? <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setUsdt(null); }}><section className="game-modal" role="dialog" aria-modal="true" aria-labelledby="usdt-title"><button className="modal-close" aria-label="Close USDT payment" onClick={() => setUsdt(null)}><X /></button><span className="card-kicker"><Wallet /> Manual payment review</span><h2 id="usdt-title">{usdt === "vip" ? "VIP Pass" : "Mega Pack"}</h2><p>Send exactly <strong>{STORE[usdt].usdt} USDT (TRC20)</strong>, then paste your transaction ID. Your item is credited after admin approval.</p><label>Payment wallet</label><div className="wallet-copy"><code>{USDT_WALLET}</code><button aria-label="Copy USDT wallet" onClick={() => { void navigator.clipboard.writeText(USDT_WALLET); setCopied(true); toast.success("Wallet copied"); window.setTimeout(() => setCopied(false), 1800); }}>{copied ? <Check /> : <Copy />}</button></div><label htmlFor="usdt-txid">64-character transaction ID</label><input id="usdt-txid" value={txid} onChange={(e) => setTxid(e.target.value)} placeholder="Paste TXID" autoCapitalize="off" /><Button className="neon-button" disabled={!/^[a-fA-F0-9]{64}$/.test(txid) || submit.isPending} onClick={() => { if (requireTelegram() && usdt) submit.mutate(usdt); }}>{submit.isPending ? "Submitting…" : `Submit ${STORE[usdt].usdt} USDT payment`}</Button></section></div> : null}
    </main>
  );
}
