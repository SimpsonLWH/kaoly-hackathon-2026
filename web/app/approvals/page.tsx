"use client";
// Plain approval queue: Tom quotes and billing items in one list. Reskin later.
import { useApprovals } from "@/lib/hooks/useApprovals";

const eur = (c: number) => `EUR ${(c / 100).toFixed(2)}`;

export default function ApprovalsPage() {
  const { items, busy, last, decide } = useApprovals();
  return (
    <main>
      <h1>Approvals</h1>
      <p><a href="/">Home</a> · <a href="/feed">Feed</a> · <a href="/case/new">Ask Tom (bakery)</a></p>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            [{i.kind}] [{i.state}] {i.title}: {eur(i.amount_cents)} HT. Owner {i.owner}. On approve: {i.on_approve}{" "}
            {i.state === "pending" && (
              <>
                <button disabled={busy === i.id} onClick={() => decide(i.id, "approve")}>Approve</button>{" "}
                <button disabled={busy === i.id} onClick={() => decide(i.id, "reject", "Rejected in queue")}>Reject</button>
              </>
            )}
            {i.evidence.length > 0 && <small> Sources: {i.evidence.slice(0, 3).map((s) => `${s.file}#${s.key}`).join(", ")}</small>}
          </li>
        ))}
      </ul>
      {last && <pre>{JSON.stringify(last, null, 2).slice(0, 2000)}</pre>}
    </main>
  );
}
