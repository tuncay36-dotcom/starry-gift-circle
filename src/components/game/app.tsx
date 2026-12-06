import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Gem, Star, Users, Crown, ArrowUpRight, Gift, RotateCw, Trophy, Copy, Check, X, ShieldCheck, ChevronRight, Zap, Send, Wallet, Flame } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { GIFTS, splitAmount } from "@/lib/gifts";
import { STORE, USDT_WALLET, WHEEL, levelOf } from "@/lib/economy";
import { createGift, getState, setPool } from "@/lib/game.functions";
import { adminRequests, gameAction, purchaseStars, reviewUsdt, submitUsdt } from "@/lib/rewards.functions";

export type Screen = "play" | "wheel" | "rewards" | "store";
type WebApp = { initData: string; ready: () => void; expand: () => void; openInvoice: (url: string, cb: (s: string) => void) => void; openTelegramLink?: (url: string) => void; HapticFeedback?: { impactOccurred: (s: string) => void } };
function telegram() { return (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp; }
const guest = { userId: 0, name: "Player", balance: 0, inPool: false, poolSize: 0, adminWallet: 0, xp: 0, vip: false, boosted: false, freeSpin: true, paidSpins: 0, checkedIn: false, streak: 0, referrals: 0, isAdmin: false, leaders: [], requests: [], history: [] } satisfies Awaited<ReturnType<typeof getState>>;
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
  useEffect(() => { const wa = telegram(); if (wa?.initData) { wa.ready(); wa.expand(); setInitData(wa.initData); } setChecked(true); }, []);
  const state = useQuery({ queryKey: ["state", initData], queryFn: () => fetchState({ data: { initData: initData ?? "" } }), enabled: Boolean(initData), refetchInterval: 8000, retry: 1 });
  const requests = useQuery({ queryKey: ["admin", initData], queryFn: () => requestsFn({ data: { initData: initData ?? "" } }), enabled: Boolean(admin && state.data?.isAdmin), refetchInterval: 15000 });
  const s = state.data ?? guest;
  const refresh = () => qc.invalidateQueries({ queryKey: ["state"] });
  const requireTelegram = () => { if (!initData) { toast("Open GameLevel in Telegram to play"); return false; } return true; };
  const error = (e: Error) => toast.error(e.message || "Please try again");
  const pool = useMutation({ mutationFn: (join: boolean) => poolFn({ data: { initData: initData ?? "", join } }), onSuccess: refresh, onError: error });
  function invoice(link: string, success: string) {
    const wa = telegram();
    if (!wa?.openInvoice) { toast.error("Open in Telegram to pay with Stars"); return; }
    wa.openInvoice(link, status => { if (status === "paid") { toast.success(success); void refresh(); setTimeout(() => void refresh(), 1500); } else if (status === "failed") toast.error("Payment failed. No reward has been granted."); });
  }
  const gift = useMutation({ mutationFn: (giftId: string) => giftFn({ data: { initData: initData ?? "", giftId } }), onSuccess: r => { if ("error" in r) toast.error(r.error); else invoice(r.link, `Gift sent to ${r.recipient}`); }, onError: error });
  const purchase = useMutation({ mutationFn: (product: "vip" | "spin") => starsFn({ data: { initData: initData ?? "", product } }), onSuccess: r => invoice(r.link, "Payment received. Your rewards are on the way."), onError: error });
  const checkin = useMutation({ mutationFn: () => actionFn({ data: { initData: initData ?? "", id: crypto.randomUUID(), action: "checkin" } }), onSuccess: r => { toast.success(`+${r.xp} XP claimed`); void refresh(); }, onError: error });
  const submit = useMutation({ mutationFn: (product: "vip" | "mega") => usdtFn({ data: { initData: initData ?? "", product, txid } }), onSuccess: () => { toast.success("Payment submitted for review"); setUsdt(null); setTxid(""); void refresh(); }, onError: error });
  const review = useMutation({ mutationFn: (v: { id: string; approve: boolean }) => reviewFn({ data: { initData: initData ?? "", ...v } }), onSuccess: () => { toast.success("Request reviewed"); void qc.invalidateQueries({ queryKey: ["admin"] }); void refresh(); }, onError: error });
  useEffect(() => {
    if (!initData) return;
    const timer = setInterval(async () => {
      if (busy.current || (!taps.current && !batch.current)) return;
      busy.current = true;
      if (!batch.current) { batch.current = { id: crypto.randomUUID(), count: taps.current }; taps.current = 0; }
      const current = batch.current;
      try { await actionFn({ data: { initData, id: current.id, action: "tap", count: current.count } }); batch.current = null; await qc.invalidateQueries({ queryKey: ["state"] }); setPendingXp(taps.current); }
      catch { toast.error("XP sync interrupted. Retrying your saved taps."); }
      finally { busy.current = false; }
    }, 3000);
    return () => clearInterval(timer);
  }, [initData, actionFn, qc]);
  function tap() {
    if (!requireTelegram() || !state.data || taps.current >= 90) return;
    taps.current += 1; setPendingXp(p => p + 1);
    telegram()?.HapticFeedback?.impactOccurred("light");
    crystal.current?.animate([{ transform: "scale(1)" }, { transform: "scale(.94)" }, { transform: "scale(1)" }], { duration: 220 });
  }
  async function spin() {
    if (!requireTelegram() || spinning) return;
    setSpinning(true); setWheelResult("");
    try {
      const r = await actionFn({ data: { initData: initData ?? "", id: crypto.randomUUID(), action: "spin" } });
      const idx = r.index ?? 0;
      const target = 360 - (idx * 60 + 30);
      const next = rotation.current + 1800 + ((target - rotation.current % 360 + 360) % 360);
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const animation = wheelRef.current?.animate([{ transform: `rotate(${rotation.current}deg)` }, { transform: `rotate(${next}deg)` }], { duration: motion ? 0 : 4200, easing: "cubic-bezier(.12,.7,.15,1)", fill: "forwards" });
      await animation?.finished; rotation.current = next; setWheelResult(r.label ?? "Spin complete"); await refresh();
    } catch (e) { error(e instanceof Error ? e : new Error("Spin unavailable")); } finally { setSpinning(false); }
  }
  function invite() {
    if (!requireTelegram()) return;
    const url = `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/GameLevel_bot?startapp=ref_${s.userId}`)}&text=${encodeURIComponent("Join me on GameLevel 💎")}`;
    const wa = telegram(); if (wa?.openTelegramLink) wa.openTelegramLink(url); else window.open(url, "_blank", "noopener,noreferrer");
  }
  const xp = s.xp + pendingXp * (s.vip || s.boosted ? 2 : 1);
  const level = levelOf(xp);
  const titles = { play: ["Your next level", "starts with a tap."], wheel: ["A little luck.", "A golden reward."], rewards: ["Show up.", "Level up."], store: ["Make every", "tap count." ] };
  return <main className="game-shell"><Toaster />
    <header className="app-header"><Link to="/" className="brand"><span className="brand-mark"><Gem /></span><span>Game<span className="text-primary">Level</span><small>THE GOLDEN CIRCLE</small></span></Link><div className="flex items-center gap-2">{s.isAdmin && <Button variant="ghost" size="icon" title="Admin" aria-label="Admin" onClick={() => setAdmin(true)}><ShieldCheck /></Button>}<Link to="/store" className={`vip-badge ${s.vip ? "is-vip" : ""}`}><Crown /> {s.vip ? "VIP ACTIVE" : "GET VIP"}</Link></div></header>
    <div className="content-wrap">
      {checked && !initData && <div className="telegram-banner"><Send className="size-4 shrink-0" /><span>Ready to play?</span><Button variant="link" asChild><a href="https://t.me/GameLevel_bot?startapp=game">Open in Telegram <ArrowUpRight /></a></Button></div>}
      {state.isError && <div className="telegram-banner text-destructive">Your Telegram session could not be loaded.<Button variant="ghost" onClick={() => void state.refetch()}>Retry</Button></div>}
      <div className="level-strip"><span className="level-icon"><Gem className="size-4" /></span><div className="flex-1 min-w-0"><div className="flex justify-between gap-2 text-xs"><span className="font-semibold">LEVEL {level.level} <span className="text-muted-foreground font-normal">· {s.vip ? "VIP Explorer" : "Crystal Explorer"}</span></span><span className="text-muted-foreground tabular-nums">{level.progress.toLocaleString()} / 1,000 XP</span></div><progress className="xp-progress" max={1000} value={level.progress} /></div></div>
      <div className="screen-heading"><div className="eyebrow"><span className="status-dot" />{screen === "play" ? "THE CRYSTAL IS YOURS" : screen === "wheel" ? "FORTUNE FAVORS THE BOLD" : screen === "rewards" ? "CONSISTENCY PAYS OFF" : "THE VIP COLLECTION"}</div><h1>{titles[screen][0]}<br /><span>{titles[screen][1]}</span></h1></div>
      {screen === "play" && <>
        <div className="balance-row"><div><span className="stat-label">YOUR XP</span><strong><Zap className="text-crystal" />{xp.toLocaleString()}</strong></div><span className="balance-divider"/><div><span className="stat-label">REWARD STARS</span><strong><Star className="text-primary fill-current" />{s.balance.toLocaleString()}</strong></div><span className="multiplier">{s.vip || s.boosted ? "2×" : "1×"}<small>XP / TAP</small></span></div>
        <div className="crystal-scene"><div className="crystal-orbit"/><div className="crystal-ground"/><Button ref={crystal} variant="ghost" className="crystal-button" aria-label="Tap crystal to earn XP" onClick={tap}><Crystal /></Button><div className="tap-caption"><span className="tap-pulse" />TAP TO EARN XP <span className="text-crystal">+{s.vip || s.boosted ? 2 : 1}</span></div><div className="sync-status">{pendingXp ? `${pendingXp} taps syncing…` : "Your crystal. Your potential."}</div></div>
        <Link to="/store" className="vip-promo"><span className="promo-crown"><Crown /></span><span><strong>Unlock the VIP advantage</strong><small>Double XP. A whole new level.</small></span><ArrowUpRight className="size-5 text-primary" /></Link>
        <section className="game-section"><div className="section-title"><h2><Gift /> Gift pool</h2><span className="live-count"><span className="status-dot"/>{s.poolSize} players</span></div><div className="pool-status"><span>{s.inPool ? "You're in the circle" : "Find your place in the circle"}<small>{s.inPool ? "Ready to receive a little generosity." : "Join the pool to receive gifts."}</small></span><Button variant={s.inPool ? "secondary" : "default"} disabled={pool.isPending} onClick={() => requireTelegram() && pool.mutate(!s.inPool)}>{s.inPool ? "Leave" : "Join pool"}{!s.inPool && <ArrowUpRight />}</Button></div><div className="gift-grid">{GIFTS.map(g => <Button key={g.id} variant="ghost" className="gift-item" disabled={gift.isPending} onClick={() => requireTelegram() && gift.mutate(g.id)}><span className="gift-emoji">{g.emoji}</span><strong>{g.name}</strong><span className="gift-price"><Star />{g.stars}</span></Button>)}</div><div className="section-note">85% to a random recipient · 15% to Admin Wallet</div></section>
        <section className="invite-section"><div><span className="eyebrow">BETTER TOGETHER</span><h2>Bring your circle.</h2><p>Every 3 new friends: <span className="text-primary">+1 Star</span> & <span className="text-crystal">500 XP</span></p></div><Button variant="outline" onClick={invite}><Users /> Invite <ArrowUpRight /></Button><div className="referral-track">{[0,1,2].map(n => <span key={n} className={s.referrals % 3 > n ? "filled" : ""}/>)}<small>{s.referrals % 3}/3 friends · {s.referrals} total</small></div></section>
        {s.history.length > 0 && <section className="game-section"><div className="section-title"><h2>Recent gifts</h2></div>{s.history.map(h => <div key={h.id} className="activity-row"><span>{GIFTS.find(g => g.id === h.giftType)?.emoji ?? "🎁"}</span><span>{h.sent ? `Gift to ${h.other}` : `Gift from ${h.other}`}</span><strong className="text-primary">{h.sent ? "−" : "+"}{h.amount} ★</strong></div>)}</section>}
      </>}
      {screen === "wheel" && <><div className="wheel-scene"><div className="wheel-pointer"/><svg ref={wheelRef} className="lucky-wheel" viewBox="0 0 360 360" aria-label="Six-slice Lucky Wheel">{WHEEL.map((label,i) => { const a=(i*60-90)*Math.PI/180,b=((i+1)*60-90)*Math.PI/180; return <g key={label}><path className={i%2 ? "slice-dark" : "slice-gold"} d={`M180 180 L${180+164*Math.cos(a)} ${180+164*Math.sin(a)} A164 164 0 0 1 ${180+164*Math.cos(b)} ${180+164*Math.sin(b)} Z`}/><text transform={`rotate(${i*60+30} 180 180)`} x="180" y="64" textAnchor="middle" className={i%2 ? "wheel-label-light" : "wheel-label-dark"}>{label}</text></g>; })}<circle cx="180" cy="180" r="34" className="wheel-center"/><text x="180" y="192" textAnchor="middle" className="wheel-star">★</text><circle cx="180" cy="180" r="169" className="wheel-rim"/></svg></div><div className="wheel-outcome" aria-live="polite">{spinning ? "Your fortune is turning…" : wheelResult || "Six possibilities. One golden moment."}</div><Button className="primary-cta" disabled={spinning || (!s.freeSpin && s.paidSpins === 0)} onClick={() => void spin()}><RotateCw />{spinning ? "Spinning…" : s.freeSpin ? "Claim your free spin" : `Spin · ${s.paidSpins} available`}</Button><div className="section-note">One free spin every day · resets at 00:00 UTC</div><Button variant="outline" className="w-full mt-4" disabled={purchase.isPending || spinning} onClick={() => requireTelegram() && purchase.mutate("spin")}><Star className="text-primary"/>Extra spin · 10 Stars</Button><section className="game-section"><div className="section-title"><h2>The prize circle</h2><span className="text-xs text-muted-foreground">5% Star win chance</span></div><div className="prize-grid">{WHEEL.map((w,i) => <div key={w}><span>{i===2||i===3 ? <Star/> : i===5 ? <Zap/> : i===4 ? <RotateCw/> : <Gem/>}</span>{w}{i===5 && <small>1 hour · tap XP only</small>}</div>)}</div></section></>}
      {screen === "rewards" && <><section className="game-section pt-0"><div className="section-title"><h2><Flame /> Daily ritual</h2><span className="text-primary text-xs">{s.streak}-day streak</span></div><div className="streak-grid">{[1,2,3,4,5,6,7].map(n => <div key={n} className={n<=s.streak ? "claimed" : ""}><span>D{n}</span>{n<=s.streak ? <Check/> : <Gem/>}<small>{n*100}</small></div>)}</div><Button className="primary-cta mt-4" disabled={s.checkedIn || checkin.isPending} onClick={() => requireTelegram() && checkin.mutate()}>{s.checkedIn ? <Check/> : <Gift/>}{s.checkedIn ? "Today's reward claimed" : "Claim daily XP"}</Button><div className="section-note">Seven days. 2,800 XP. Keep your streak alive.</div></section><section className="game-section"><div className="section-title"><h2><Trophy /> The weekly podium</h2><span className="text-xs text-muted-foreground">Resets Monday · UTC</span></div>{s.leaders.length ? s.leaders.map((p,i) => <div className="leader-row" key={p.player_id}><span className={`rank rank-${i}`}>{i===0 ? <Crown/> : `0${i+1}`}</span><div><strong>{p.first_name}</strong><small>{p.player_id===s.userId ? "You" : "Crystal Explorer"}</small></div><strong>{p.xp.toLocaleString()} <small className="text-muted-foreground">XP</small></strong></div>) : <div className="empty-podium"><Trophy/><p>The podium is waiting.</p><span>Earn XP to take your place.</span></div>}</section><section className="invite-section"><div><span className="eyebrow">YOUR CIRCLE, YOUR REWARDS</span><h2>{s.referrals % 3}/3 friends invited</h2><p>+1 in-app Star & 500 XP per 3 new friends.</p></div><Button variant="outline" onClick={invite}><Send/>Invite</Button></section></>}
      {screen === "store" && <><div className="store-item"><div className="store-visual"><Crown/></div><div className="eyebrow text-primary">THE GOLD STANDARD</div><h2>VIP Pass</h2><p>Lifetime 2× tap XP + {STORE.vip.xp.toLocaleString()} bonus XP</p><Button className="primary-cta" disabled={s.vip || purchase.isPending} onClick={() => requireTelegram() && purchase.mutate("vip")}><Star/>{s.vip ? "VIP is active" : "Get VIP · 50 Stars"}</Button><Button variant="outline" className="w-full mt-3" disabled={s.vip} onClick={() => { if (requireTelegram()) { setTxid(""); setUsdt("vip"); } }}>Buy with USDT (TRC-20) · 5 USDT</Button></div><div className="store-item mega"><div className="flex justify-between items-center"><Gem className="size-9 text-crystal"/><span className="eyebrow">INSTANT LEVEL-UP</span></div><h2>Mega XP Pack</h2><p>10,000 XP. Your next chapter starts here.</p><Button variant="outline" className="w-full" onClick={() => { if (requireTelegram()) { setTxid(""); setUsdt("mega"); } }}>Buy with USDT (TRC-20) · 10 USDT</Button></div>{s.requests.length>0 && <section className="game-section"><div className="section-title"><h2>Your payments</h2></div>{s.requests.map(r => <div className="activity-row" key={r.id}><span>{r.product === "vip" ? "VIP Pass" : "Mega XP Pack"}</span><span className="capitalize text-primary">{r.status}</span></div>)}</section>}</>}
      <footer className="wallet-footer"><Wallet className="size-4"/><span>Admin Wallet</span><strong><Star className="size-3 fill-current"/>{s.adminWallet.toLocaleString()}</strong></footer>
    </div>
    <nav className="bottom-nav" aria-label="Main navigation">{([{ to: "/", label: "Play", icon: Gem, id: "play" }, { to: "/wheel", label: "Wheel", icon: RotateCw, id: "wheel" }, { to: "/rewards", label: "Rewards", icon: Trophy, id: "rewards" }, { to: "/store", label: "Store", icon: Crown, id: "store" }] as const).map(n => <Link key={n.id} to={n.to} className={screen===n.id ? "nav-item active" : "nav-item"} aria-current={screen===n.id ? "page" : undefined}><n.icon/><span>{n.label}</span>{screen===n.id && <i/>}</Link>)}</nav>
    {usdt && <div className="modal-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="usdt-title" className="game-modal"><div className="flex justify-between items-center"><span className="eyebrow">MANUAL PAYMENT</span><Button variant="ghost" size="icon" aria-label="Close payment" onClick={() => setUsdt(null)}><X/></Button></div><h2 id="usdt-title">{usdt==="vip" ? "VIP Pass" : "Mega XP Pack"}</h2><div className="payment-total">{STORE[usdt].usdt} <span>USDT · TRC-20</span></div><p>Send the exact amount on the TRON network. Your purchase is granted after payment review.</p><label>Receiving wallet</label><div className="wallet-copy"><code>{USDT_WALLET}</code><Button variant="ghost" size="icon" aria-label="Copy wallet address" onClick={async () => { try { await navigator.clipboard.writeText(USDT_WALLET); setCopied(true); } catch { toast.error("Could not copy address"); } }}>{copied ? <Check/> : <Copy/>}</Button></div><form onSubmit={e => { e.preventDefault(); submit.mutate(usdt); }}><label htmlFor="txid">Transaction ID (TXID)</label><input id="txid" value={txid} onChange={e => setTxid(e.target.value)} placeholder="64-character transaction hash" pattern="[a-fA-F0-9]{64}" required maxLength={64}/><Button type="submit" className="primary-cta mt-5" disabled={submit.isPending}>{submit.isPending ? "Submitting…" : "Submit for review"}<ChevronRight/></Button></form></section></div>}
    {admin && s.isAdmin && <div className="modal-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="admin-title" className="game-modal"><div className="flex justify-between items-center"><h2 id="admin-title">Payment review</h2><Button variant="ghost" size="icon" aria-label="Close admin" onClick={() => setAdmin(false)}><X/></Button></div><p>Verify the amount and receiving wallet on TRON before approving.</p>{requests.isPending ? <p>Loading…</p> : requests.isError ? <p>Could not load payments.</p> : !requests.data?.length ? <p>No pending payments.</p> : requests.data.map(r => <div className="admin-request" key={r.id}><strong>{r.product === "vip" ? "VIP · 5 USDT" : "Mega XP · 10 USDT"}</strong><small>Telegram user {r.player_id}</small><a className="text-primary break-all text-xs" href={`https://tronscan.org/#/transaction/${r.txid}`} target="_blank" rel="noreferrer">{r.txid} <ArrowUpRight className="inline size-3"/></a><div className="flex gap-2 mt-3"><Button disabled={review.isPending} onClick={() => review.mutate({ id:r.id, approve:true })}><Check/>Approve</Button><Button variant="destructive" disabled={review.isPending} onClick={() => review.mutate({ id:r.id, approve:false })}><X/>Reject</Button></div></div>)}</section></div>}
  </main>;
}
function Crystal() { return <svg viewBox="0 0 260 290" role="img" aria-label="Faceted luminous crystal"><defs><linearGradient id="crystal-main" x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--crystal-light)"/><stop offset=".45" stopColor="var(--crystal)"/><stop offset="1" stopColor="var(--crystal-dark)"/></linearGradient><linearGradient id="crystal-edge"><stop stopColor="var(--crystal-light)"/><stop offset="1" stopColor="var(--crystal)"/></linearGradient></defs><path d="M130 12 221 76 235 170 130 278 25 170 39 76Z" fill="url(#crystal-main)"/><path d="m130 12-42 85 42 56 42-56Z" fill="var(--crystal-light)" opacity=".8"/><path d="m39 76 49 21-63 73Z" fill="var(--crystal-light)" opacity=".7"/><path d="m221 76-49 21 63 73Z" fill="var(--crystal-dark)" opacity=".7"/><path d="m88 97 42 56-105 17Z" fill="var(--crystal)"/><path d="m172 97-42 56 105 17Z" fill="var(--crystal-dark)" opacity=".5"/><path d="m25 170 105-17v125Z" fill="var(--crystal-dark)" opacity=".8"/><path d="m235 170-105-17v125Z" fill="var(--crystal)" opacity=".65"/><path d="m130 12-42 85 42 56 42-56ZM39 76l49 21-63 73 105-17 105 17-63-73 49-21M130 153v125" fill="none" stroke="var(--crystal-light)" strokeWidth="1.2" opacity=".6"/><path d="m130 12 91 64 14 94-105 108L25 170l14-94Z" fill="none" stroke="url(#crystal-edge)" strokeWidth="2"/><path d="m125 63 5-13 5 13 13 5-13 5-5 13-5-13-13-5Z" fill="var(--crystal-light)"/></svg>; }
