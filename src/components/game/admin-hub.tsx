import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ExternalLink, Instagram, ListChecks, Megaphone, Music2, Send, ShieldCheck, Wallet, X, Youtube } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ADVERTISE_PLATFORMS, type AdPlatform } from "@/config/advertise";
import { formatStars } from "@/lib/economy";
import { adminHub, reviewCampaign, reviewTask, reviewUsdt, reviewWithdrawal } from "@/lib/rewards.functions";

type Kind = "usdt" | "task" | "campaign" | "withdrawal";
type AdminTab = "campaigns" | "usdt" | "tasks" | "withdrawals";

function PlatformBadge({ platform }: { platform: string }) {
  const spec = ADVERTISE_PLATFORMS.find((p) => p.id === platform);
  const label = spec?.label ?? "Telegram";
  const icon = platform === "youtube"
    ? <Youtube />
    : platform === "instagram"
      ? <Instagram />
      : platform === "tiktok"
        ? <Music2 />
        : <Send />;
  return <span className={`admin-platform-pill ${platform as AdPlatform}`}>{icon}{label}</span>;
}

function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function AdminHub({ initData, onClose }: { initData: string; onClose: () => void }) {
  const [tab, setTab] = useState<AdminTab>("campaigns");
  const load = useServerFn(adminHub);
  const usdtFn = useServerFn(reviewUsdt);
  const taskFn = useServerFn(reviewTask);
  const campaignFn = useServerFn(reviewCampaign);
  const withdrawalFn = useServerFn(reviewWithdrawal);
  const query = useQuery({ queryKey: ["admin-hub", initData], queryFn: () => load({ data: { initData } }), refetchInterval: 15000 });
  const review = useMutation({
    mutationFn: ({ kind, id, approve }: { kind: Kind; id: string; approve: boolean }) => {
      const input = { data: { initData, id, approve } };
      if (kind === "usdt") return usdtFn(input);
      if (kind === "task") return taskFn(input);
      if (kind === "campaign") return campaignFn(input);
      return withdrawalFn(input);
    },
    onSuccess: () => { toast.success("Review saved"); void query.refetch(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const data = query.data;
  const actions = (kind: Kind, id: string, approveLabel = "Approve") => (
    <div className="review-actions">
      <Button className="approve-button" disabled={review.isPending} onClick={() => review.mutate({ kind, id, approve: true })}><Check />{approveLabel}</Button>
      <Button variant="destructive" disabled={review.isPending} onClick={() => review.mutate({ kind, id, approve: false })}><X />Reject</Button>
    </div>
  );

  return (
    <div className="admin-panel">
      <div className="admin-heading"><div><span className="card-kicker"><ShieldCheck /> Verified owner</span><h1>Review center</h1></div><Button variant="ghost" onClick={onClose}>Close</Button></div>
      {query.isPending ? <p className="loading-copy">Loading pending reviews…</p> : null}
      {query.isError ? <div className="error-banner">Could not load reviews. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div> : null}
      {data ? <>
        <div className="admin-tabs" role="tablist" aria-label="Admin review categories">
          <button role="tab" aria-selected={tab === "campaigns"} className={tab === "campaigns" ? "active" : ""} onClick={() => setTab("campaigns")}><Megaphone />Ad Campaigns <span>{data.campaigns.length}</span></button>
          <button role="tab" aria-selected={tab === "usdt"} className={tab === "usdt" ? "active" : ""} onClick={() => setTab("usdt")}><Wallet />USDT <span>{data.usdt.length}</span></button>
          <button role="tab" aria-selected={tab === "tasks"} className={tab === "tasks" ? "active" : ""} onClick={() => setTab("tasks")}><ListChecks />Tasks <span>{data.submissions.length}</span></button>
          <button role="tab" aria-selected={tab === "withdrawals"} className={tab === "withdrawals" ? "active" : ""} onClick={() => setTab("withdrawals")}><Wallet />Withdraw <span>{data.withdrawals.length}</span></button>
        </div>

        {tab === "campaigns" ? (
          <section className="admin-section" role="tabpanel">
            <h2>Ad Campaigns <span>{data.campaigns.length}</span></h2>
            {data.campaigns.length === 0 ? <p>No pending ad campaigns.</p> : data.campaigns.map((row) => {
              const targetHref = safeExternalUrl(row.target_url || row.youtube_url);
              return (
                <article className="review-card" key={row.id}>
                  <div className="campaign-admin-head">
                    <PlatformBadge platform={row.platform} />
                    <span className="campaign-admin-price">{row.target_clicks.toLocaleString("en-US")} Clicks · {row.price_usdt} USDT</span>
                  </div>
                  <strong>{row.title || "Sponsored Campaign"}</strong>
                  <p>Advertiser ID: {row.advertiser_id}</p>
                  {targetHref ? <a className="campaign-link" href={targetHref} target="_blank" rel="noreferrer">{targetHref}<ExternalLink /></a> : <code>{row.target_url || row.youtube_url}</code>}
                  <code>TXID: {row.txid ?? "No TXID provided"}</code>
                  {actions("campaign", row.id, "Approve")}
                </article>
              );
            })}
          </section>
        ) : null}

        {tab === "usdt" ? (
          <section className="admin-section" role="tabpanel">
            <h2>USDT payments <span>{data.usdt.length}</span></h2>
            {data.usdt.length === 0 ? <p>No pending payments.</p> : data.usdt.map((row) => <article className="review-card" key={row.id}><strong>{row.product.toUpperCase()} · User {row.player_id}</strong><code>{row.txid}</code>{actions("usdt", row.id)}</article>)}
          </section>
        ) : null}

        {tab === "tasks" ? (
          <section className="admin-section" role="tabpanel">
            <h2>Task screenshots <span>{data.submissions.length}</span></h2>
            {data.submissions.length === 0 ? <p>No pending screenshots.</p> : data.submissions.map((row) => <article className="review-card" key={row.id}><strong>{row.title} · User {row.playerId}</strong>{row.proofUrl ? <a href={row.proofUrl} target="_blank" rel="noreferrer"><img src={row.proofUrl} alt={`Task proof from user ${row.playerId}`} /><span><ExternalLink />Open full screenshot</span></a> : <p>Proof preview unavailable.</p>}{actions("task", row.id)}</article>)}
          </section>
        ) : null}

        {tab === "withdrawals" ? (
          <section className="admin-section" role="tabpanel">
            <h2>Withdrawals <span>{data.withdrawals.length}</span></h2>
            {data.withdrawals.length === 0 ? <p>No pending withdrawals.</p> : data.withdrawals.map((row) => <article className="review-card" key={row.id}><strong>{formatStars(Number(row.amount))} Stars · User {row.player_id}</strong><p>{row.method.replaceAll("_", " ")}</p><code>{row.destination}</code>{actions("withdrawal", row.id, "Mark as paid")}</article>)}
          </section>
        ) : null}
      </> : null}
    </div>
  );
}
