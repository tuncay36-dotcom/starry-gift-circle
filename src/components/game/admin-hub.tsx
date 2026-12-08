import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ExternalLink, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminHub, reviewCampaign, reviewTask, reviewUsdt, reviewWithdrawal } from "@/lib/rewards.functions";

type Kind = "usdt" | "task" | "campaign" | "withdrawal";

export function AdminHub({ initData, onClose }: { initData: string; onClose: () => void }) {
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
  const actions = (kind: Kind, id: string, approveLabel = "Approve") => <div className="review-actions"><Button className="approve-button" disabled={review.isPending} onClick={() => review.mutate({ kind, id, approve: true })}><Check />{approveLabel}</Button><Button variant="destructive" disabled={review.isPending} onClick={() => review.mutate({ kind, id, approve: false })}><X />Reject</Button></div>;

  return (
    <div className="admin-panel">
      <div className="admin-heading"><div><span className="card-kicker"><ShieldCheck /> Verified owner</span><h1>Review center</h1></div><Button variant="ghost" onClick={onClose}>Close</Button></div>
      {query.isPending ? <p className="loading-copy">Loading pending reviews…</p> : null}
      {query.isError ? <div className="error-banner">Could not load reviews. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div> : null}
      {data ? <>
        <section className="admin-section"><h2>USDT payments <span>{data.usdt.length}</span></h2>{data.usdt.length === 0 ? <p>No pending payments.</p> : data.usdt.map((row) => <article className="review-card" key={row.id}><strong>{row.product.toUpperCase()} · User {row.player_id}</strong><code>{row.txid}</code>{actions("usdt", row.id)}</article>)}</section>
        <section className="admin-section"><h2>Task screenshots <span>{data.submissions.length}</span></h2>{data.submissions.length === 0 ? <p>No pending screenshots.</p> : data.submissions.map((row) => <article className="review-card" key={row.id}><strong>{row.title} · User {row.playerId}</strong>{row.proofUrl ? <a href={row.proofUrl} target="_blank" rel="noreferrer"><img src={row.proofUrl} alt={`Task proof from user ${row.playerId}`} /><span><ExternalLink />Open full screenshot</span></a> : <p>Proof preview unavailable.</p>}{actions("task", row.id)}</article>)}</section>
        <section className="admin-section"><h2>Ad campaigns <span>{data.campaigns.length}</span></h2>{data.campaigns.length === 0 ? <p>No pending campaigns.</p> : data.campaigns.map((row) => <article className="review-card" key={row.id}><strong>User {row.advertiser_id} · {row.payment_method === "stars" ? "250 Stars" : "5 USDT"}</strong><a className="campaign-link" href={row.youtube_url} target="_blank" rel="noreferrer">{row.youtube_url}<ExternalLink /></a>{actions("campaign", row.id, "Approve & publish")}</article>)}</section>
        <section className="admin-section"><h2>Withdrawals <span>{data.withdrawals.length}</span></h2>{data.withdrawals.length === 0 ? <p>No pending withdrawals.</p> : data.withdrawals.map((row) => <article className="review-card" key={row.id}><strong>{row.amount} Stars · User {row.player_id}</strong><p>{row.method.replaceAll("_", " ")}</p><code>{row.destination}</code>{actions("withdrawal", row.id, "Mark as paid")}</article>)}</section>
      </> : null}
    </div>
  );
}
