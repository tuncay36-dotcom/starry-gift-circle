import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Check, Clock3, Copy, ExternalLink, Flame, Gift, Instagram, ListChecks, Megaphone, Music2, PlayCircle, Send, Trophy, Upload, Users, Wallet, X, Youtube } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ADVERTISE_PACKAGES,
  ADVERTISE_PLATFORMS,
  ADVERTISE_USDT_NETWORK,
  ADVERTISE_USDT_WALLET,
  SPONSORED_TASK_REWARD_STARS,
  SPONSORED_TASK_WAIT_SECONDS,
  getAdvertisePackage,
  isValidPlatformUrl,
  type AdPackageClicks,
  type AdPlatform,
} from "@/config/advertise";
import {
  ADSGRAM_BLOCK_ID,
  AD_WATCH_DAILY_LIMIT,
  AD_WATCH_REWARD_STARS,
  QUALIFIED_REFERRAL_MIN_ADS,
  REFERRAL_MILESTONES,
  SOCIAL_TASKS,
  STORE,
  WITHDRAW_MINIMUM,
  WITHDRAW_MIN_REFERRALS,
  formatStars,
  usdtEquivalent,
} from "@/lib/economy";
import { claimReferral, claimSocialTask, claimSponsoredTask, gameAction, requestWithdrawal, submitCampaign, submitTaskProof } from "@/lib/rewards.functions";
import type { getState } from "@/lib/game.functions";

type State = Awaited<ReturnType<typeof getState>>;
export type RewardTab = "referrals" | "tasks" | "withdraw";
type Tab = RewardTab;
type Proof = { taskId: string; contentType: "image/png" | "image/jpeg" | "image/webp"; image: string };
type SocialTaskId = (typeof SOCIAL_TASKS)[number]["id"];

type AdsgramController = {
  show: () => Promise<{ done: boolean; description?: string; state?: string; error?: boolean }>;
};
type AdsgramGlobal = {
  init: (params: { blockId: string }) => AdsgramController;
};

let adsgramScriptPromise: Promise<AdsgramGlobal | undefined> | null = null;
function loadAdsgram(): Promise<AdsgramGlobal | undefined> {
  if (typeof window === "undefined") return Promise.resolve(undefined);
  const existing = (window as unknown as { Adsgram?: AdsgramGlobal }).Adsgram;
  if (existing) return Promise.resolve(existing);
  if (!adsgramScriptPromise) {
    adsgramScriptPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://sad.adsgram.ai/js/sad.min.js";
      script.async = true;
      script.onload = () => resolve((window as unknown as { Adsgram?: AdsgramGlobal }).Adsgram);
      script.onerror = () => {
        adsgramScriptPromise = null;
        resolve(undefined);
      };
      document.head.appendChild(script);
    });
  }
  return adsgramScriptPromise;
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
}

function PlatformIcon({ platform }: { platform: AdPlatform }) {
  if (platform === "youtube") return <Youtube />;
  if (platform === "instagram") return <Instagram />;
  if (platform === "tiktok") return <Music2 />;
  return <Send />;
}

export function RewardsHub({ state: s, initData, refresh, initialTab = "referrals" }: { state: State; initData: string; refresh: () => Promise<unknown>; initialTab?: RewardTab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [copied, setCopied] = useState(false);
  const [activeTask, setActiveTask] = useState<{ id: string; seconds: number } | null>(null);
  const [socialTimers, setSocialTimers] = useState<Partial<Record<SocialTaskId, number>>>({});
  const [sponsoredTimers, setSponsoredTimers] = useState<Record<string, number>>({});
  const [adBusy, setAdBusy] = useState(false);
  const [promote, setPromote] = useState(false);
  const [adPlatform, setAdPlatform] = useState<AdPlatform>("telegram");
  const [campaignTitle, setCampaignTitle] = useState("");
  const [campaignUrl, setCampaignUrl] = useState("");
  const [targetClicks, setTargetClicks] = useState<AdPackageClicks>(100);
  const [campaignTxid, setCampaignTxid] = useState("");
  const [walletCopied, setWalletCopied] = useState(false);
  const [amount, setAmount] = useState(String(WITHDRAW_MINIMUM));
  const [method, setMethod] = useState<"usdt_ton" | "usdt_trc20" | "telegram_stars">("usdt_ton");
  const [destination, setDestination] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const actionFn = useServerFn(gameAction);
  const claimFn = useServerFn(claimReferral);
  const socialClaimFn = useServerFn(claimSocialTask);
  const sponsoredClaimFn = useServerFn(claimSponsoredTask);
  const proofFn = useServerFn(submitTaskProof);
  const campaignFn = useServerFn(submitCampaign);
  const withdrawFn = useServerFn(requestWithdrawal);
  const error = (e: Error) => toast.error(e.message || "Please try again");
  const requireTelegram = () => {
    if (!initData) { toast("Open GameLevel in Telegram to continue"); return false; }
    return true;
  };

  useEffect(() => {
    if (tab === "tasks") void loadAdsgram();
  }, [tab]);

  useEffect(() => {
    if (!activeTask || activeTask.seconds <= 0) return;
    const timer = window.setTimeout(() => setActiveTask((current) => current ? { ...current, seconds: Math.max(0, current.seconds - 1) } : null), 1000);
    return () => window.clearTimeout(timer);
  }, [activeTask]);

  useEffect(() => {
    const running = (Object.entries(socialTimers) as [SocialTaskId, number | undefined][]).some(([, sec]) => typeof sec === "number" && sec > 0);
    if (!running) return;
    const timer = window.setTimeout(() => {
      setSocialTimers((current) => {
        const next: Partial<Record<SocialTaskId, number>> = { ...current };
        for (const key of Object.keys(next) as SocialTaskId[]) {
          const val = next[key];
          if (typeof val === "number" && val > 0) next[key] = val - 1;
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [socialTimers]);

  useEffect(() => {
    const running = Object.values(sponsoredTimers).some((sec) => sec > 0);
    if (!running) return;
    const timer = window.setTimeout(() => {
      setSponsoredTimers((current) => {
        const next: Record<string, number> = { ...current };
        for (const key of Object.keys(next)) {
          const val = next[key];
          if (typeof val === "number" && val > 0) next[key] = val - 1;
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [sponsoredTimers]);

  const checkin = useMutation({
    mutationFn: () => actionFn({ data: { initData, id: crypto.randomUUID(), action: "checkin" } }),
    onSuccess: (result) => { toast.success(`+${result.xp} XP claimed`); void refresh(); },
    onError: error,
  });
  const watchAd = useMutation({
    mutationFn: () => actionFn({ data: { initData, id: crypto.randomUUID(), action: "watch_ad" } }),
    onSuccess: () => { toast.success(`+${formatStars(AD_WATCH_REWARD_STARS)} Stars earned!`); void refresh(); },
    onError: error,
  });
  const claim = useMutation({
    mutationFn: (milestone: 1 | 3 | 5 | 10) => claimFn({ data: { initData, milestone } }),
    onSuccess: () => { toast.success("Referral reward claimed"); void refresh(); },
    onError: error,
  });
  const socialClaim = useMutation({
    mutationFn: (taskId: SocialTaskId) => socialClaimFn({ data: { initData, taskId } }),
    onSuccess: (result) => {
      toast.success(`+${formatStars(result.stars)} Stars claimed!`);
      setSocialTimers((current) => {
        const next = { ...current };
        delete next[result.taskId as SocialTaskId];
        return next;
      });
      void refresh();
    },
    onError: error,
  });
  const sponsoredClaim = useMutation({
    mutationFn: (campaignId: string) => sponsoredClaimFn({ data: { initData, campaignId } }),
    onSuccess: (result) => {
      toast.success(`+${formatStars(result.stars)} Stars claimed!`);
      setSponsoredTimers((current) => {
        const next = { ...current };
        delete next[result.campaignId];
        return next;
      });
      void refresh();
    },
    onError: error,
  });
  const proof = useMutation({
    mutationFn: (input: Proof) => proofFn({ data: { initData, ...input } }),
    onSuccess: () => { toast.success("Screenshot submitted for review"); setActiveTask(null); void refresh(); },
    onError: error,
  });
  const campaign = useMutation({
    mutationFn: () => campaignFn({
      data: {
        initData,
        platform: adPlatform,
        title: campaignTitle.trim(),
        url: campaignUrl.trim(),
        targetClicks,
        txid: campaignTxid.trim(),
      },
    }),
    onSuccess: () => {
      toast.success("Campaign submitted for admin review");
      setPromote(false);
      setAdPlatform("telegram");
      setCampaignTitle("");
      setCampaignUrl("");
      setTargetClicks(100);
      setCampaignTxid("");
      void refresh();
    },
    onError: error,
  });
  const withdrawal = useMutation({
    mutationFn: () => withdrawFn({ data: { initData, amount: Math.round(Number(amount) * 100) / 100, method, destination } }),
    onSuccess: () => { toast.success("Withdrawal requested"); setDestination(""); void refresh(); },
    onError: error,
  });

  async function handleWatchAd() {
    if (!requireTelegram() || adBusy || watchAd.isPending) return;
    if (s.adsWatchedToday >= AD_WATCH_DAILY_LIMIT) {
      toast.error(`Daily limit reached (${AD_WATCH_DAILY_LIMIT}/${AD_WATCH_DAILY_LIMIT})`);
      return;
    }
    setAdBusy(true);
    try {
      const Adsgram = await loadAdsgram();
      if (!Adsgram) {
        toast.error("Ad player could not be loaded. Please try again.");
        return;
      }
      const controller = Adsgram.init({ blockId: ADSGRAM_BLOCK_ID });
      const res = await controller.show();
      if (res?.done && !res?.error) {
        await watchAd.mutateAsync();
      } else {
        toast.error(res?.description || "Ad was not completed");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : (typeof e === "object" && e !== null && "description" in e ? String((e as { description: unknown }).description) : "Ad unavailable right now");
      toast.error(msg || "Ad unavailable right now");
    } finally {
      setAdBusy(false);
    }
  }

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

  const parsedAmount = Number(amount);
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount >= WITHDRAW_MINIMUM && parsedAmount <= s.balance;
  const referralsMet = s.referrals >= WITHDRAW_MIN_REFERRALS;
  const adLimitReached = s.adsWatchedToday >= AD_WATCH_DAILY_LIMIT;
  const selectedPlatformSpec = ADVERTISE_PLATFORMS.find((p) => p.id === adPlatform) ?? ADVERTISE_PLATFORMS[0]!;
  const selectedPackage = getAdvertisePackage(targetClicks) ?? ADVERTISE_PACKAGES[0];
  const campaignUrlValid = isValidPlatformUrl(adPlatform, campaignUrl);
  const campaignTxidValid = /^[a-zA-Z0-9+/_=-]{16,128}$/.test(campaignTxid.trim());
  const campaignTitleValid = campaignTitle.trim().length >= 3 && campaignTitle.trim().length <= 80;

  return (
    <div className="screen-stack">
      <section className="neon-card daily-card">
        <div><span className="card-kicker"><Flame /> Daily streak</span><strong>{s.streak} days</strong><small>Claim up to 700 XP each day</small></div>
        <Button className="gold-button" disabled={s.checkedIn || checkin.isPending} onClick={() => { if (requireTelegram()) checkin.mutate(); }}>{s.checkedIn ? <Check /> : <Gift />}{s.checkedIn ? "Claimed" : "Claim"}</Button>
      </section>

      <div className="rewards-tabs" role="tablist" aria-label="Rewards sections">
        <button role="tab" aria-selected={tab === "referrals"} className={tab === "referrals" ? "active" : ""} onClick={() => setTab("referrals")}><Users />Referrals</button>
        <button role="tab" aria-selected={tab === "tasks"} className={tab === "tasks" ? "active" : ""} onClick={() => setTab("tasks")}><ListChecks />Tasks</button>
        <button role="tab" aria-selected={tab === "withdraw"} className={tab === "withdraw" ? "active" : ""} onClick={() => setTab("withdraw")}><Wallet />Withdraw</button>
      </div>

      {tab === "referrals" ? (
        <section className="screen-stack" role="tabpanel">
          <div className="neon-card referral-hero">
            <span className="card-kicker">Your referral crew</span>
            <div className="referral-count"><strong>{s.referrals}</strong><span>qualified<br /><small>{s.totalReferrals} total joined</small></span></div>
            <p>Friends qualify when they watch at least {QUALIFIED_REFERRAL_MIN_ADS} AdsGram ads and become VIP or reach 1,000 XP.</p>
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
          <article className="neon-card task-card">
            <div className="task-heading">
              <span className="youtube-icon"><PlayCircle /></span>
              <div>
                <strong>Watch Ad &amp; Earn</strong>
                <small>+{formatStars(AD_WATCH_REWARD_STARS)} Stars · {s.adsWatchedToday} / {AD_WATCH_DAILY_LIMIT} today</small>
              </div>
            </div>
            <Button className="gold-button" disabled={adBusy || watchAd.isPending || adLimitReached} onClick={() => void handleWatchAd()}>
              <PlayCircle />
              {adBusy || watchAd.isPending ? "Loading Ad…" : adLimitReached ? `Daily Limit Reached (${AD_WATCH_DAILY_LIMIT}/${AD_WATCH_DAILY_LIMIT})` : "Watch Ad & Earn"}
            </Button>
          </article>

          {SOCIAL_TASKS.map((task) => {
            const completed = s.completedSocialTasks.includes(task.id);
            const remaining = socialTimers[task.id];
            const counting = typeof remaining === "number" && remaining > 0;
            const ready = remaining === 0;
            const claimingThis = socialClaim.isPending && socialClaim.variables === task.id;
            return (
              <article className="neon-card task-card" key={task.id}>
                <div className="task-heading">
                  <span className={`task-icon ${task.id}`}><PlatformIcon platform={task.id} /></span>
                  <div>
                    <strong>{task.title}</strong>
                    <small>+{formatStars(task.rewardStars)} Stars</small>
                  </div>
                </div>
                {completed ? (
                  <div className="status-banner approved"><Check />Completed</div>
                ) : ready ? (
                  <Button className="gold-button" disabled={socialClaim.isPending} onClick={() => { if (requireTelegram()) socialClaim.mutate(task.id); }}>
                    <Gift />{claimingThis ? "Claiming…" : "Claim"}
                  </Button>
                ) : (
                  <>
                    <Button
                      className="task-button"
                      disabled={counting}
                      onClick={() => {
                        if (!requireTelegram()) return;
                        window.open(task.url, "_blank", "noopener,noreferrer");
                        setSocialTimers((current) => ({ ...current, [task.id]: task.waitSeconds }));
                      }}
                    >
                      <ExternalLink />{counting ? `Checking… ${remaining}s` : task.title}
                    </Button>
                    {counting ? <div className="timer-track"><span style={{ width: `${((task.waitSeconds - remaining) / task.waitSeconds) * 100}%` }} /></div> : null}
                  </>
                )}
              </article>
            );
          })}

          <Button className="neon-button promote-button" onClick={() => setPromote(true)}><Megaphone />Advertise / Promote Channel</Button>

          {s.sponsoredTasks.length > 0 ? (
            <>
              <div className="section-title"><h2><Megaphone /> Sponsored tasks</h2><span>+{formatStars(SPONSORED_TASK_REWARD_STARS)} Stars</span></div>
              {s.sponsoredTasks.map((task) => {
                const remaining = sponsoredTimers[task.id];
                const counting = typeof remaining === "number" && remaining > 0;
                const ready = remaining === 0;
                const claimingThis = sponsoredClaim.isPending && sponsoredClaim.variables === task.id;
                const platformLabel = ADVERTISE_PLATFORMS.find((p) => p.id === task.platform)?.label ?? "Channel";
                return (
                  <article className="neon-card task-card" key={task.id}>
                    <div className="task-heading">
                      <span className={`task-icon ${task.platform}`}><PlatformIcon platform={task.platform} /></span>
                      <div>
                        <strong>{task.title || `${platformLabel} Campaign`}</strong>
                        <small>+{formatStars(task.rewardStars)} Stars · {task.remainingClicks.toLocaleString("en-US")} / {task.targetClicks.toLocaleString("en-US")} clicks left</small>
                      </div>
                    </div>
                    {task.completed ? (
                      <div className="status-banner approved"><Check />Completed</div>
                    ) : ready ? (
                      <Button className="gold-button" disabled={sponsoredClaim.isPending} onClick={() => { if (requireTelegram()) sponsoredClaim.mutate(task.id); }}>
                        <Gift />{claimingThis ? "Claiming…" : "Claim"}
                      </Button>
                    ) : (
                      <>
                        <Button
                          className="task-button"
                          disabled={counting}
                          onClick={() => {
                            if (!requireTelegram()) return;
                            window.open(task.url, "_blank", "noopener,noreferrer");
                            setSponsoredTimers((current) => ({ ...current, [task.id]: SPONSORED_TASK_WAIT_SECONDS }));
                          }}
                        >
                          <ExternalLink />{counting ? `Checking… ${remaining}s` : `Visit ${platformLabel} & Earn`}
                        </Button>
                        {counting ? <div className="timer-track"><span style={{ width: `${((SPONSORED_TASK_WAIT_SECONDS - remaining) / SPONSORED_TASK_WAIT_SECONDS) * 100}%` }} /></div> : null}
                      </>
                    )}
                  </article>
                );
              })}
            </>
          ) : null}

          <p className="section-intro">Watch YouTube campaigns for 20 seconds, upload proof, and earn +0.50 Stars after admin review.</p>
          {s.tasks.length === 0 ? <div className="neon-card empty-state"><Youtube /><strong>No active YouTube tasks yet</strong><p>Approved screenshot tasks will appear here.</p></div> : null}
          {s.tasks.map((task) => {
            const counting = activeTask?.id === task.id;
            const ready = counting && activeTask.seconds === 0;
            const rewardLabel = task.reward_type === "stars"
              ? `+${formatStars(task.reward_amount)} Stars`
              : task.reward_type === "xp"
                ? `+${task.reward_amount} XP`
                : `+${task.reward_amount} Spin Ticket`;
            return <article className="neon-card task-card" key={task.id}>
              <div className="task-heading"><span className="youtube-icon"><Youtube /></span><div><strong>{task.title}</strong><small>{rewardLabel}</small></div></div>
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
          {s.campaigns.length ? (
            <div className="campaign-history">
              <h3>Your campaigns</h3>
              {s.campaigns.map((row) => {
                const platformLabel = ADVERTISE_PLATFORMS.find((p) => p.id === row.platform)?.label ?? "Campaign";
                const remaining = Math.max(0, row.target_clicks - row.current_clicks);
                return (
                  <div key={row.id}>
                    <div className="campaign-history-info">
                      <strong>{row.title || row.target_url || row.youtube_url}</strong>
                      <small>{platformLabel} · {remaining.toLocaleString("en-US")} / {row.target_clicks.toLocaleString("en-US")} clicks left · {row.price_usdt} USDT</small>
                    </div>
                    <strong className={`status-text ${row.status}`}>{row.status}</strong>
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "withdraw" ? (
        <section className="screen-stack" role="tabpanel">
          <div className="neon-card withdraw-balance"><span>Withdrawable balance</span><strong>{formatStars(s.balance)} <small>Stars</small></strong><p>≈ {formatStars(usdtEquivalent(s.balance))} USDT</p></div>
          <div className="neon-card withdrawal-form">
            <h3>Request a withdrawal</h3>
            <p>VIP + {WITHDRAW_MIN_REFERRALS} active referrals required · Minimum {WITHDRAW_MINIMUM} Stars ({formatStars(usdtEquivalent(WITHDRAW_MINIMUM))} USDT). Requests stay Pending until manually approved by an admin; rejected requests are refunded.</p>
            <label htmlFor="payout-method">Payout method</label>
            <select id="payout-method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}><option value="usdt_ton">USDT · TON</option><option value="usdt_trc20">USDT · TRC20</option><option value="telegram_stars">Telegram Stars Gift</option></select>
            <label htmlFor="payout-destination">Wallet address / @username</label>
            <input id="payout-destination" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Your payout destination" />
            <label htmlFor="payout-amount">Amount in Stars</label>
            <input id="payout-amount" type="number" min={WITHDRAW_MINIMUM} max={s.balance} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Button className="neon-button" disabled={!s.vip || !referralsMet || s.balance < WITHDRAW_MINIMUM || !amountValid || destination.trim().length < 3 || withdrawal.isPending} onClick={() => { if (requireTelegram()) withdrawal.mutate(); }}><Wallet />{withdrawal.isPending ? "Submitting…" : "Request withdrawal"}</Button>
            {!s.vip ? <small className="form-hint">Buy the {STORE.vip.stars} Stars VIP Pass to unlock withdrawals.</small> : null}
            {!referralsMet ? <small className="form-hint">Invite {WITHDRAW_MIN_REFERRALS - s.referrals} more active {WITHDRAW_MIN_REFERRALS - s.referrals === 1 ? "friend" : "friends"} ({s.referrals}/{WITHDRAW_MIN_REFERRALS} active referrals required).</small> : null}
          </div>
          <div className="history-list"><h3>Withdrawal history</h3>{s.withdrawals.length === 0 ? <p>No withdrawal requests yet.</p> : s.withdrawals.map((row) => <article key={row.id}><div><strong>{formatStars(row.amount)} Stars</strong><small>{row.method.replaceAll("_", " ")} · {row.destination}</small></div><span className={`status-text ${row.status}`}>{row.status}</span></article>)}</div>
        </section>
      ) : null}

      <section className="leaderboard-section">
        <h2><Trophy /> Weekly leaderboard</h2>
        {s.leaders.length === 0 ? <p>No XP earned this week yet.</p> : s.leaders.map((leader, index) => <div className="leader-row" key={leader.userId}><span>#{index + 1}</span><strong>{leader.name || "Player"}</strong><b>{leader.xp.toLocaleString("en-US")} XP</b></div>)}
      </section>

      {promote ? (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setPromote(false); }}>
          <section className="game-modal" role="dialog" aria-modal="true" aria-labelledby="promote-title">
            <button className="modal-close" aria-label="Close advertise form" onClick={() => setPromote(false)}><X /></button>
            <span className="card-kicker"><Megaphone /> Advertise with USDT</span>
            <h2 id="promote-title">Promote your channel</h2>
            <p>Select a platform and click package, send USDT, and submit your TXID. Approved campaigns go live in Tasks at +{formatStars(SPONSORED_TASK_REWARD_STARS)} Stars per completion.</p>

            <label>Platform</label>
            <div className="platform-grid" role="radiogroup" aria-label="Campaign platform">
              {ADVERTISE_PLATFORMS.map((platform) => (
                <button
                  key={platform.id}
                  type="button"
                  role="radio"
                  aria-checked={adPlatform === platform.id}
                  className={`platform-chip ${adPlatform === platform.id ? "active" : ""}`}
                  onClick={() => setAdPlatform(platform.id)}
                >
                  <PlatformIcon platform={platform.id} />
                  <span>{platform.label}</span>
                </button>
              ))}
            </div>

            <label htmlFor="campaign-title">Campaign Title</label>
            <input
              id="campaign-title"
              value={campaignTitle}
              maxLength={80}
              onChange={(e) => setCampaignTitle(e.target.value)}
              placeholder="e.g. Join our Telegram Channel"
            />

            <label htmlFor="campaign-url">{selectedPlatformSpec.label} Link (URL)</label>
            <input
              id="campaign-url"
              type="url"
              value={campaignUrl}
              onChange={(e) => setCampaignUrl(e.target.value)}
              placeholder={selectedPlatformSpec.placeholder}
            />
            {campaignUrl.trim().length > 0 && !campaignUrlValid ? (
              <small className="form-hint">Enter a valid {selectedPlatformSpec.label} URL (e.g. {selectedPlatformSpec.placeholder}).</small>
            ) : null}

            <label>Click Package</label>
            <div className="package-grid" role="radiogroup" aria-label="Click package">
              {ADVERTISE_PACKAGES.map((pkg) => (
                <button
                  key={pkg.clicks}
                  type="button"
                  role="radio"
                  aria-checked={targetClicks === pkg.clicks}
                  className={`package-card ${targetClicks === pkg.clicks ? "active" : ""}`}
                  onClick={() => setTargetClicks(pkg.clicks)}
                >
                  <strong>{pkg.label}</strong>
                  <span>{pkg.usdt} USDT</span>
                </button>
              ))}
            </div>

            <label>Send exactly {selectedPackage.usdt} USDT ({ADVERTISE_USDT_NETWORK})</label>
            <div className="wallet-copy">
              <code>{ADVERTISE_USDT_WALLET}</code>
              <button
                type="button"
                aria-label="Copy USDT wallet"
                onClick={() => {
                  void navigator.clipboard.writeText(ADVERTISE_USDT_WALLET);
                  setWalletCopied(true);
                  toast.success("USDT wallet copied");
                  window.setTimeout(() => setWalletCopied(false), 1800);
                }}
              >
                {walletCopied ? <Check /> : <Copy />}
              </button>
            </div>
            <div className="network-warning" role="alert">
              <AlertTriangle />
              <span>Network: <strong>USDT (TRC20 Only)</strong></span>
            </div>

            <label htmlFor="campaign-txid">Transaction ID (TXID / Hash)</label>
            <input
              id="campaign-txid"
              value={campaignTxid}
              onChange={(e) => setCampaignTxid(e.target.value)}
              placeholder="Paste your USDT TXID / hash"
              autoCapitalize="off"
            />

            <Button
              className="neon-button"
              disabled={!campaignTitleValid || !campaignUrlValid || !campaignTxidValid || campaign.isPending}
              onClick={() => { if (requireTelegram()) campaign.mutate(); }}
            >
              {campaign.isPending ? "Submitting…" : "Submit Campaign"}
            </Button>
          </section>
        </div>
      ) : null}
    </div>
  );
}
