import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock3, Copy, ExternalLink, Flame, Gift, Megaphone, Send, Trophy, Upload, Users, Wallet, X, Youtube } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AD_PACKAGE, REFERRAL_MILESTONES, STORE, WITHDRAW_MINIMUM, usdtEquivalent } from "@/lib/economy";
import { claimReferral, gameAction, requestWithdrawal, submitCampaign, submitTaskProof } from "@/lib/rewards.functions";
import type { getState } from "@/lib/game.functions";

type State = Awaited<ReturnType<typeof getState>>;
export type RewardTab = "referrals" | "tasks" | "withdraw";
type Tab = RewardTab;
type Proof = { taskId: string; contentType: "image/png" | "image/jpeg" | "image/webp"; image: string };

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}

export function RewardsHub({ state: s, initData, refresh, initialTab = "referrals" }: { state: State; initData: string; refresh: () => Promise<unknown>; initialTab?: RewardTab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [copied, setCopied] = useState(false);
  const [activeTask, setActiveTask] = useState<{ id: string; seconds: number } | null>(null);
  const [promote, setPromote] = useState(false);
  const [campaignUrl, setCampaignUrl] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"stars" | "usdt">("stars");
  const [amount, setAmount] = useState("100");
  const [method, setMethod] = useState<"usdt_ton" | "usdt_trc20" | "telegram_stars">("usdt_ton");
  const [destination, setDestination] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const checkinFn = useServerFn(gameAction);
  const claimFn = useServerFn(claimReferral);
  const proofFn = useServerFn(submitTaskProof);
  const campaignFn = useServerFn(submitCampaign);
  const withdrawFn = useServerFn(requestWithdrawal);
  const error = (e: Error) => toast.error(e.message || "Please try again");
  const requireTelegram = () => {
    if (!initData) { toast("Open GameLevel in Telegram to continue"); return false; }
    return true;
  };

  useEffect(() => {
    if (!activeTask) return;
    if (activeTask.seconds <= 0) return;
    const timer = window.setTimeout(() => setActiveTask((current) => current ? { ...current, seconds: Math.max(0, current.seconds - 1) } : null), 1000);
    return () => window.clearTimeout(timer);
  }, [activeTask]);

  const checkin = useMutation({
    mutationFn: () => checkinFn({ data: { initData, id: crypto.randomUUID(), action: "checkin" } }),
    onSuccess: (result) => { toast.success(`+${result.xp} XP claimed`); void refresh(); },
    onError: error,
  });
  const claim = useMutation({
    mutationFn: (milestone: 1 | 3 | 5 | 10) => claimFn({ data: { initData, milestone } }),
    onSuccess: () => { toast.success("Referral reward claimed"); void refresh(); },
    onError: error,
  });
  const proof = useMutation({
    mutationFn: (input: Proof) => proofFn({ data: { initData, ...input } }),
    onSuccess: () => { toast.success("Screenshot submitted for review"); setActiveTask(null); void refresh(); },
    onError: error,
  });
  const campaign = useMutation({
    mutationFn: () => campaignFn({ data: { initData, url: campaignUrl, paymentMethod } }),
    onSuccess: () => { toast.success("Campaign submitted for review"); setPromote(false); setCampaignUrl(""); void refresh(); },
    onError: error,
  });
  const withdrawal = useMutation({
    mutationFn: () => withdrawFn({ data: { initData, amount: Number(amount), method, destination } }),
    onSuccess: () => { toast.success("Withdrawal requested"); setDestination(""); void refresh(); },
    onError: error,
  });

  const invite = `https://t.me/GameLevel_bot?startapp=ref_${s.userId}`;
  const share = `https://t.me/share/url?url=${encodeURIComponent(invite)}&text=${encodeURIComponent("Join me on GameLevel")}`;
  const copyInvite = async () => {
    await navigator.clipboard.writeText(invite);
    setCopied(true);
    toast.success("Invite link copied");
    window.setTimeout(() => setCopied(false), 1800);
  };
  const chooseProof = async (taskId: string, file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { toast.error("Choose a PNG, JPEG or WebP image"); return; }
    if (file.size > 3 * 1024 * 1024) { toast.error("Image must be smaller than 3 MB"); return; }
    try {
      const image = await readImage(file);
      proof.mutate({ taskId, contentType: file.type as Proof["contentType"], image });
    } catch (e) { error(e instanceof Error ? e : new Error("Upload failed")); }
  };

  return (
    <div className="screen-stack">
      <section className="neon-card daily-card">
        <div><span className="card-kicker"><Flame /> Daily streak</span><strong>{s.streak} days</strong><small>Claim up to 700 XP each day</small></div>
        <Button className="gold-button" disabled={s.checkedIn || checkin.isPending} onClick={() => { if (requireTelegram()) checkin.mutate(); }}>{s.checkedIn ? <Check /> : <Gift />}{s.checkedIn ? "Claimed" : "Claim"}</Button>
      </section>

      <div className="rewards-tabs" role="tablist" aria-label="Rewards sections">
        <button role="tab" aria-selected={tab === "referrals"} className={tab === "referrals" ? "active" : ""} onClick={() => setTab("referrals")}><Users />Referrals</button>
        <button role="tab" aria-selected={tab === "tasks"} className={tab === "tasks" ? "active" : ""} onClick={() => setTab("tasks")}><Youtube />YouTube</button>
        <button role="tab" aria-selected={tab === "withdraw"} className={tab === "withdraw" ? "active" : ""} onClick={() => setTab("withdraw")}><Wallet />Withdraw</button>
      </div>

      {tab === "referrals" ? (
        <section className="screen-stack" role="tabpanel">
          <div className="neon-card referral-hero">
            <span className="card-kicker">Your referral crew</span>
            <div className="referral-count"><strong>{s.referrals}</strong><span>qualified<br /><small>{s.totalReferrals} total joined</small></span></div>
            <p>Friends qualify when they become VIP or reach 1,000 XP.</p>
            <div className="copy-field"><span>{invite}</span><button aria-label="Copy invite link" onClick={() => void copyInvite()}>{copied ? <Check /> : <Copy />}</button></div>
            <Button className="neon-button" onClick={() => window.open(share, "_blank", "noopener,noreferrer")}><Send />Share invite</Button>
          </div>
          <div className="milestone-list">
            {REFERRAL_MILESTONES.map((milestone) => {
              const claimed = s.claimedMilestones.includes(milestone.count);
              const unlocked = s.referrals >= milestone.count;
              return <article className={`neon-card milestone ${unlocked ? "unlocked" : ""}`} key={milestone.count}>
                <div className="milestone-number">{milestone.count}</div>
                <div><strong>{milestone.count} qualified {milestone.count === 1 ? "referral" : "referrals"}</strong><p>{milestone.label}</p></div>
                <Button size="sm" variant={claimed ? "secondary" : "default"} disabled={claimed || !unlocked || claim.isPending} onClick={() => { if (requireTelegram()) claim.mutate(milestone.count); }}>{claimed ? "Claimed" : unlocked ? "Claim" : "Locked"}</Button>
              </article>;
            })}
          </div>
        </section>
      ) : null}

      {tab === "tasks" ? (
        <section className="screen-stack" role="tabpanel">
          <Button className="neon-button promote-button" onClick={() => setPromote(true)}><Megaphone />Advertise / Promote Channel</Button>
          <p className="section-intro">Watch for 20 seconds, upload proof, and receive your reward after admin review.</p>
          {s.tasks.length === 0 ? <div className="neon-card empty-state"><Youtube /><strong>No active tasks yet</strong><p>Approved channel campaigns will appear here.</p></div> : null}
          {s.tasks.map((task) => {
            const counting = activeTask?.id === task.id;
            const ready = counting && activeTask.seconds === 0;
            return <article className="neon-card task-card" key={task.id}>
              <div className="task-heading"><span className="youtube-icon"><Youtube /></span><div><strong>{task.title}</strong><small>+{task.reward_amount} {task.reward_type === "xp" ? "XP" : "Spin Ticket"}</small></div></div>
              {task.submissionStatus ? <div className={`status-banner ${task.submissionStatus}`}>{task.submissionStatus === "pending" ? <Clock3 /> : <Check />}{task.submissionStatus === "pending" ? "Pending review" : task.submissionStatus === "approved" ? "Reward approved" : "Submission rejected"}</div> : <>
                <Button className="task-button" disabled={counting || proof.isPending} onClick={() => {
                  if (!requireTelegram()) return;
                  window.open(task.url, "_blank", "noopener,noreferrer");
                  setActiveTask({ id: task.id, seconds: 20 });
                }}><ExternalLink />{counting ? `Watching… ${activeTask.seconds}s` : "Watch & Subscribe"}</Button>
                {counting ? <div className="timer-track"><span style={{ width: `${((20 - activeTask.seconds) / 20) * 100}%` }} /></div> : null}
                {ready ? <><input ref={fileRef} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void chooseProof(task.id, e.target.files?.[0])} /><Button className="gold-button" disabled={proof.isPending} onClick={() => fileRef.current?.click()}><Upload />{proof.isPending ? "Uploading…" : "Upload Screenshot"}</Button></> : null}
              </>}
            </article>;
          })}
          {s.campaigns.length ? <div className="campaign-history"><h3>Your campaigns</h3>{s.campaigns.map((row) => <div key={row.id}><span>{row.payment_method === "stars" ? `${AD_PACKAGE.stars} Stars` : `${AD_PACKAGE.usdt} USDT`}</span><strong className={`status-text ${row.status}`}>{row.status}</strong></div>)}</div> : null}
        </section>
      ) : null}

      {tab === "withdraw" ? (
        <section className="screen-stack" role="tabpanel">
          <div className="neon-card withdraw-balance"><span>Withdrawable balance</span><strong>{s.balance} <small>Stars</small></strong><p>≈ {usdtEquivalent(s.balance).toFixed(2)} USDT</p></div>
          <div className="neon-card withdrawal-form">
            <h3>Request a withdrawal</h3>
            <p>VIP required · Minimum {WITHDRAW_MINIMUM} Stars ({usdtEquivalent(WITHDRAW_MINIMUM)} USDT). Manual review; rejected requests are refunded.</p>
            <label htmlFor="payout-method">Payout method</label>
            <select id="payout-method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}><option value="usdt_ton">USDT · TON</option><option value="usdt_trc20">USDT · TRC20</option><option value="telegram_stars">Telegram Stars Gift</option></select>
            <label htmlFor="payout-destination">Wallet address / @username</label>
            <input id="payout-destination" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Your payout destination" />
            <label htmlFor="payout-amount">Amount in Stars</label>
            <input id="payout-amount" type="number" min={WITHDRAW_MINIMUM} max={s.balance} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Button className="neon-button" disabled={!s.vip || s.balance < WITHDRAW_MINIMUM || Number(amount) < WITHDRAW_MINIMUM || Number(amount) > s.balance || destination.trim().length < 3 || withdrawal.isPending} onClick={() => { if (requireTelegram()) withdrawal.mutate(); }}><Wallet />{withdrawal.isPending ? "Submitting…" : "Request withdrawal"}</Button>
            {!s.vip ? <small className="form-hint">Buy the {STORE.vip.stars} Star VIP Pass to unlock withdrawals.</small> : null}
          </div>
          <div className="history-list"><h3>Withdrawal history</h3>{s.withdrawals.length === 0 ? <p>No withdrawal requests yet.</p> : s.withdrawals.map((row) => <article key={row.id}><div><strong>{row.amount} Stars</strong><small>{row.method.replaceAll("_", " ")} · {row.destination}</small></div><span className={`status-text ${row.status}`}>{row.status}</span></article>)}</div>
        </section>
      ) : null}

      <section className="leaderboard-section">
        <h2><Trophy /> Weekly leaderboard</h2>
        {s.leaders.length === 0 ? <p>No XP earned this week yet.</p> : s.leaders.map((leader, index) => <div className="leader-row" key={leader.userId}><span>#{index + 1}</span><strong>{leader.name || "Player"}</strong><b>{leader.xp.toLocaleString()} XP</b></div>)}
      </section>

      {promote ? <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setPromote(false); }}><section className="game-modal" role="dialog" aria-modal="true" aria-labelledby="promote-title">
        <button className="modal-close" aria-label="Close campaign form" onClick={() => setPromote(false)}><X /></button>
        <span className="card-kicker"><Megaphone /> Grow your audience</span><h2 id="promote-title">Promote your channel</h2>
        <p>{AD_PACKAGE.size} views/subscribers · {AD_PACKAGE.stars} Stars or {AD_PACKAGE.usdt} USDT. Your request is reviewed before the task goes live.</p>
        <label htmlFor="campaign-url">YouTube channel or video URL</label><input id="campaign-url" value={campaignUrl} onChange={(e) => setCampaignUrl(e.target.value)} placeholder="https://youtube.com/@yourchannel" />
        <label htmlFor="campaign-payment">Preferred payment</label><select id="campaign-payment" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as "stars" | "usdt")}><option value="stars">{AD_PACKAGE.stars} Telegram Stars</option><option value="usdt">{AD_PACKAGE.usdt} USDT</option></select>
        <Button className="neon-button" disabled={!campaignUrl.trim() || campaign.isPending} onClick={() => { if (requireTelegram()) campaign.mutate(); }}>{campaign.isPending ? "Submitting…" : "Submit campaign"}</Button>
      </section></div> : null}
    </div>
  );
}
