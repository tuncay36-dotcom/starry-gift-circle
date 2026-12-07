import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

export type Transaction = {
  id: string;
  label: string;
  detail: string;
  status: string;
  createdAt: string;
  received: boolean;
};

export function TransactionHistory({ title, rows }: { title: string; rows: Transaction[] }) {
  return (
    <section className="pt-2 pb-4" aria-label={title}>
      <h2 className="mb-3 font-semibold text-foreground">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No transactions yet.</p> : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.id} className="flex gap-3 py-3">
              {row.received ? <ArrowDownLeft className="mt-1 size-4 shrink-0 text-primary" /> : <ArrowUpRight className="mt-1 size-4 shrink-0 text-muted-foreground" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
                  <span className="font-medium text-foreground">{row.label}</span>
                  <span className="capitalize text-muted-foreground">{row.status}</span>
                </div>
                <p className="break-all text-xs text-muted-foreground">{row.detail}</p>
                <time className="text-xs text-muted-foreground" dateTime={row.createdAt}>{new Date(row.createdAt).toISOString().slice(0, 16).replace("T", " ")} UTC</time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}