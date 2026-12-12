import { useEffect, useState } from "react";
import {
  Check, Clock3, Copy, ExternalLink, Flame, Gift,
  Instagram, Megaphone, Music2, Send, Trophy, Users, Wallet, Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  addHistory, saveLocalState, type LocalCampaign, type LocalGameState,
} from "@/lib/local-engine";

export type RewardTab = "referrals" | "tasks" | "withdraw";

function PlatformIcon({ platform }: { platform: LocalCampaign["platform"] }) {
  if (platform === "youtube") return <Youtube className="h-5 w-5 text-red-400" />;
  if (platform === "instagram") return <Instagram className="h-5 w-5 text-pink-400" />;
  if (platform === "tiktok") return <Music2 className="h-5 w-5 text-cyan-400" />;
  return <Send className="h-5 w-5 text-sky-400" />;
}

export function RewardsHub({
  state: s, refresh, initialTab = "referrals",
}: {
  state: LocalGameState;
  initData?: string;
  refresh: () => Promise<unknown> | void;
  initialTab?: RewardTab;
}) {
  const [tab, setTab] = useState<RewardTab>(initialTab);
  const [copied, setCopied] = useState(false);
  const [timers, setTimers] = useState<Record<string, number>>({});
  const [readyToClaim, setReadyToClaim] = useState<Record<string, boolean>>({});
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [platform, setPlatform] = useState<LocalCampaign["platform"]>("tiktok");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [amount, setAmount] = useState("10");
  const [method, setMethod] = useState<"usdt_ton" | "usdt_trc20" | "telegram_stars">("usdt_ton");
  const [destination, setDestination] = useState("");

  useEffect(() => { setTab(initialTab); }, [initialTab]);

  useEffect(() => {
    const keys = Object.keys(timers).filter((k) => timers[k] > 0);
    if (!keys.length) return;
    const t = window.setTimeout(() => {
      setTimers((prev) => {
        const u = { ...prev };
        for (const k of keys) {
          if (u[k] <= 1) {
            delete u[k];
            setReadyToClaim((rc) => ({ ...rc, [k]: true }));
          } else u[k] -= 1;
        }
        return u;
      });
    }, 1000);
    return () => window.clearTimeout(t);
  }, [timers]);

  function handleDailyCheckin() {
    if (s.checkedIn) return toast("Already claimed today!");
    const next = { ...s, lastCheckinDate: new Date().toDateString(), checkedIn: true };
    next.streak += 1;
    next.xp += 100;
    next.balance = Number((next.balance + 0.1).toFixed(2));
    addHistory(next, "Daily Check-in", 0.1);
    saveLocalState(next);
    void refresh();
    toast.success("+0.10 Stars & +100 XP claimed!");
  }

  function handleStartSmmTask(task: LocalCampaign) {
    window.open(task.url, "_blank", "noopener,noreferrer");
    setTimers((prev) => ({ ...prev, [task.id]: 10 }));
    toast("Follow/Subscribe and wait 10s to claim!");
  }

  function handleClaimSmmTask(task: LocalCampaign) {
    if (s.completedCampaignIds.includes(task.id)) return;
    const next = { ...s };
    next.completedCampaignIds = [...next.completedCampaignIds, task.id];
    next.balance = Number((next.balance + task.reward).toFixed(2));
    next.xp += 50;
    next.campaigns = next.campaigns.map((c) =>
      c.id === task.id ? { ...c, completedClicks: c.completedClicks + 1 } : c
    );
    addHistory(next, `${task.platform.toUpperCase()}: ${task.title}`, task.reward);
    saveLocalState(next);
    setReadyToClaim((p) => { const c = { ...p }; delete c[task.id]; return c; });
    void refresh();
    toast.success(`+${task.reward.toFixed(2)} Stars claimed!`);
  }

  function handleCreateSmmCampaign() {
    const cleanUrl = url.trim();
    if (!cleanUrl.startsWith("http")) return toast.error("Enter a valid https:// link");
    const newC: LocalCampaign = {
      id: `smm_${Date.now()}`,
      platform,
      title: title.trim() || `Follow/Subscribe on ${platform.toUpperCase()}`,
      url: cleanUrl,
      reward: platform === "youtube" ? 0.5 : 0.25,
      targetClicks: 100,
      completedClicks: 0,
      status: "approved",
    };
    const next = { ...s, campaigns: [newC, ...s.campaigns] };
    saveLocalState(next);
    void refresh();
    setTitle("");
    setUrl("");
    setPromoteOpen(false);
    toast.success("SMM Task published!");
  }

  function handleWithdraw() {
    const val = Number(amount);
    if (!Number.isFinite(val) || val < 10) return toast.error("Minimum is 10 Stars");
    if (val > s.balance) return toast.error("Insufficient Stars balance");
    if (!destination.trim()) return toast.error("Enter wallet address or @username");
    const next = { ...s, balance: Number((s.balance - val).toFixed(2)) };
    next.withdrawals = [
      { id: crypto.randomUUID(), amount: val, method, destination: destination.trim(), status: "pending", createdAt: new Date().toISOString() },
      ...next.withdrawals,
    ];
    addHistory(next, `Withdraw (${method})`, -val);
    saveLocalState(next);
    void refresh();
    setDestination("");
    toast.success("Withdrawal request saved!");
  }
  const refLink = "https://t.me";

  function copyRef() {
    navigator.clipboard?.writeText(refLink);
    setCopied(true);
    toast.success("Invite link copied!");
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/5 p-1.5">
        {(["referrals", "tasks", "withdraw"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex flex-col items-center gap-1 rounded-xl py-2.5 text-xs font-semibold capitalize ${
              tab === t ? "bg-gradient-to-r from-cyan-400 to-fuchsia-500 text-slate-950" : "text-slate-400"
            }`}
          >
            {t === "referrals" && <Users className="h-4 w-4" />}
            {t === "tasks" && <Trophy className="h-4 w-4" />}
            {t === "withdraw" && <Wallet className="h-4 w-4" />}
            {t}
          </button>
        ))}
      </div>

      {tab === "referrals" && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="font-bold">Invite Friends & Earn</div>
          <p className="text-xs text-slate-400">Share @GameLevel_bot to invite players and earn bonus Stars.</p>
          <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-cyan-300">
            {refLink}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={copyRef} variant="outline" className="border-white/15 bg-white/5 text-white">
              {copied ? <Check className="mr-1.5 h-4 w-4 text-emerald-400" /> : <Copy className="mr-1.5 h-4 w-4" />}
              {copied ? "Copied" : "Copy Link"}
            </Button>
            <Button onClick={() => window.open(`https://t.me{encodeURIComponent(refLink)}&text=${encodeURIComponent("Join GameLevel and earn Stars!")}`, "_blank")} className="bg-cyan-400 font-bold text-slate-950">
              Share
            </Button>
          </div>
        </div>
      )}

      {tab === "tasks" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs uppercase text-slate-400">Daily Streak</div>
                <div className="text-lg font-bold">{s.streak} days</div>
              </div>
            </div>
            <Button onClick={handleDailyCheckin} disabled={s.checkedIn} className="bg-amber-400 font-semibold text-slate-950">
              <Gift className="mr-1.5 h-4 w-4" />
              {s.checkedIn ? "Claimed" : "Claim"}
            </Button>
          </div>

          <Button onClick={() => setPromoteOpen((p) => !p)} className="w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 py-5 font-bold text-slate-950">
            <Megaphone className="mr-2 h-4 w-4" />
            Advertise / Promote (TikTok, IG, YT)
          </Button>

          {promoteOpen && (
            <div className="space-y-2.5 rounded-2xl border border-white/15 bg-white/5 p-4">
              <div className="grid grid-cols-4 gap-1.5">
                {(["tiktok", "instagram", "youtube", "telegram"] as const).map((p) => (
                  <button key={p} onClick={() => setPlatform(p)} className={`rounded-lg py-1.5 text-xs font-bold capitalize ${platform === p ? "bg-amber-400 text-slate-950" : "bg-white/10 text-slate-300"}`}>
                    {p}
                  </button>
                ))}
              </div>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title" className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white" />
              <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white" />
              <Button onClick={handleCreateSmmCampaign} className="w-full bg-amber-400 font-bold text-slate-950">Publish Task</Button>
            </div>
          )}

          {s.campaigns.map((task) => {
            const done = s.completedCampaignIds.includes(task.id);
            const left = timers[task.id] || 0;
            const ready = readyToClaim[task.id];
            return (
              <div key={task.id} className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                    <PlatformIcon platform={task.platform} />
                  </div>
                  <div>
                    <div className="font-bold">{task.title}</div>
                    <div className="text-xs text-amber-400">+{task.reward.toFixed(2)} Stars · {task.completedClicks}/{task.targetClicks} done</div>
                  </div>
                </div>
                {done ? (
                  <Button disabled className="w-full bg-white/10 text-slate-400"><Check className="mr-1.5 h-4 w-4" /> Completed</Button>
                ) : ready ? (
                  <Button onClick={() => handleClaimSmmTask(task)} className="w-full bg-emerald-400 font-bold text-slate-950">Claim +{task.reward.toFixed(2)} Stars</Button>
                ) : left > 0 ? (
                  <Button disabled className="w-full bg-white/10 text-cyan-300"><Clock3 className="mr-1.5 h-4 w-4 animate-spin" /> Wait {left}s...</Button>
                ) : (
                  <Button onClick={() => handleStartSmmTask(task)} variant="outline" className="w-full border-white/15 bg-white/5 text-white"><ExternalLink className="mr-1.5 h-4 w-4" /> Follow / Open</Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "withdraw" && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Available Balance</span>
            <span className="font-bold text-amber-400">{s.balance.toFixed(2)} Stars</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["usdt_ton", "usdt_trc20", "telegram_stars"] as const).map((m) => (
              <button key={m} onClick={() => setMethod(m)} className={`rounded-xl border py-2 text-xs font-bold ${method === m ? "border-cyan-400 bg-cyan-400/15 text-cyan-300" : "border-white/10 text-slate-400"}`}>
                {m === "usdt_ton" ? "USDT (TON)" : m === "usdt_trc20" ? "USDT (TRC20)" : "TG Stars"}
              </button>
            ))}
          </div>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white" />
          <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Wallet Address or @username" className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white" />
          <Button onClick={handleWithdraw} className="w-full bg-amber-400 font-bold text-slate-950">Request Withdrawal</Button>
        </div>
      )}
    </div>
  );
}
