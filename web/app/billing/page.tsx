"use client";
// Plain functional page. Styling comes later.
import { useState } from "react";
import { decide, useBillingList, useTrace, type Category } from "@/lib/billing/useBilling";

const eur = (c: number) => `€${(c / 100).toFixed(2)}`;

export default function BillingPage() {
  const [category, setCategory] = useState<Category>("candidate_unbilled");
  const { data, error, reload } = useBillingList(category);
  const [traceId, setTraceId] = useState<string | null>(null);
  const [last, setLast] = useState<string>("");
  const trace = useTrace(traceId);

  async function act(id: string, action: "approve" | "reject") {
    const reason = action === "reject" ? window.prompt("Reason for rejecting?") ?? undefined : undefined;
    const r = await decide(id, action, reason);
    setLast(JSON.stringify({ ok: r.ok, error: r.error, already: r.already, ledger_category: r.ledger_event?.category, ledger: r.ledger }));
    await reload();
  }

  return (
    <main>
      <h1>Billing chaser</h1>
      <p>
        <button onClick={() => setCategory("candidate_unbilled")}>Candidate unbilled work</button>{" "}
        <button onClick={() => setCategory("billed_overdue")}>Already billed, overdue</button>
      </p>
      {error && <p>Error: {error}</p>}
      {data && (
        <section>
          <p>Snapshot {data.snapshot_date}. Candidates {data.counts.candidates} ({eur(data.totals.candidate_cents)} HT, older {eur(data.totals.candidate_older_cents)}). Offsets {data.counts.offset}. Overdue {data.counts.overdue} ({eur(data.totals.overdue_ttc_cents)} TTC).</p>
          <p>Demo ledger: billable_candidate {eur(data.ledger.billable_candidate)}, overdue_cash {eur(data.ledger.overdue_cash)}, cash collected {eur(data.ledger.cash_collected_cents)}.</p>
          {last && <pre>{last}</pre>}
          <ol>
            {data.items.map(({ item, row }: { item: any; row: any }) => (
              <li key={item.id}>
                <strong>{item.title}</strong> {eur(item.amount_cents)} [{item.state}]
                <div>Why: {row.why}</div>
                {row.missing && <div>Missing: {row.missing.join("; ")}</div>}
                <div>Reject if: {row.how_to_reject}</div>
                <div>On approve: {item.on_approve}</div>
                <button onClick={() => act(item.id, "approve")}>Approve</button>{" "}
                <button onClick={() => act(item.id, "reject")}>Reject</button>{" "}
                <button onClick={() => setTraceId(row.visit_id ?? row.invoice_id)}>Trace</button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {trace && (
        <section>
          <h2>Trace {trace.id}</h2>
          <pre>{JSON.stringify({ status: trace.status, visit: trace.visit, contract: trace.contract, invoices: trace.invoices, explanation: trace.explanation }, null, 2)}</pre>
        </section>
      )}
    </main>
  );
}
