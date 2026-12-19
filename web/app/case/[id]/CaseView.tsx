"use client";
// Plain, unstyled case page. Exercises the logic only; the reskin replaces this markup.
import { formatDuration, formatEuros, useCase } from "@/lib/tom/useCase";

export default function CaseView({ id }: { id: string }) {
  const { view, error, busy, approve, reject, accept } = useCase(id);
  if (!view) return <main>{error ? `Error: ${error}` : "Loading..."}</main>;
  const q = view.quote;
  return (
    <main>
      <h1>
        Case {view.meta.case_code}: {view.case.customer_label}
      </h1>
      <p>
        Quote {q.id}. State: <strong>{q.state}</strong>
        {q.sent_simulated ? " (sandbox send, no email left the system)" : ""}
      </p>
      {error && <p role="alert">Error: {error}</p>}

      <h2>Lines (excl. VAT)</h2>
      <ul>
        {q.lines.map((l, i) => (
          <li key={i}>
            {l.label}: {l.qty} x {formatEuros(l.unit_cents)} = {formatEuros(Math.round(l.qty * l.unit_cents))}
            {l.source && (
              <small>
                {" "}
                [source: {l.source.file} / {l.source.key}]
              </small>
            )}
          </li>
        ))}
      </ul>
      <p>Total: {formatEuros(q.value_cents)} HT</p>
      {q.lines.length > 0 && (
        <p>
          <a href={`/api/cases/${id}/pdf`} target="_blank" rel="noreferrer">
            Open PDF (demo quote, not a commercial offer)
          </a>
        </p>
      )}

      <h2>Review</h2>
      {view.approval && <p>On approve: {view.approval.on_approve}</p>}
      <button disabled={busy || q.state !== "ready_for_review"} onClick={approve}>
        Approve
      </button>{" "}
      <button disabled={busy || q.state !== "ready_for_review"} onClick={() => reject("Rejected from case page")}>
        Reject
      </button>{" "}
      <button disabled={busy || q.state !== "approved"} onClick={approve}>
        Retry send
      </button>{" "}
      <button disabled={busy || q.state !== "sent"} onClick={accept}>
        Accept as customer (sandbox)
      </button>

      <h2>Clocks</h2>
      <ul>
        <li>Request to review-ready: {formatDuration(view.clocks.request_to_review_ready_ms)}</li>
        <li>Request to send (actual): {formatDuration(view.clocks.request_to_send_ms)}</li>
        <li>Waiting to send (actual): {formatDuration(view.clocks.ready_to_send_ms)}</li>
        <li>Request to sandbox send (simulated): {formatDuration(view.clocks.request_to_sandbox_send_ms)}</li>
      </ul>

      <h2>Missing information</h2>
      <ul>
        {q.missing.map((m) => (
          <li key={m.field}>
            {m.field}: asked of {m.asked_of}, {m.answered_at ? `answered${m.simulated_answer ? " (Simulated reply)" : ""}` : "open"}
          </li>
        ))}
      </ul>

      <h2>Thread</h2>
      <ol>
        {view.meta.thread.map((t) => (
          <li key={t.id}>
            <strong>{t.from}</strong> ({t.kind}
            {t.label ? `, ${t.label}` : ""}
            {t.simulated ? ", simulated" : ""}): {t.text}
          </li>
        ))}
      </ol>

      <h2>Feed</h2>
      <ol>
        {view.events.map((e) => (
          <li key={e.id}>
            {e.ts.slice(11, 19)} [{e.kind}] {e.label} <small>({e.simulated ? "simulated" : "real"}, {e.mode})</small>
          </li>
        ))}
      </ol>
    </main>
  );
}
