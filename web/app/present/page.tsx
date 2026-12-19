"use client";
// Plain presenter page. No styling on purpose: the reskin comes later.
// Keys: Space/Enter/Right = next, Left = back, S = skip, M = reduced motion, Home = restart.

import { useEffect, useState } from "react";
import { usePresenter } from "../../lib/court/usePresenter";
import { motionFor } from "../../lib/court/sequence";
import { FACTS } from "../../lib/court/evidence";
import { QUOTES } from "../../lib/court/quotes";
import type { FactValue } from "../../lib/court/evidence";
import { formatEuros, type CostEvaluation, type CostAssumption, type CostDecision } from "../../lib/court/cost";

export default function PresentPage() {
  const [panel, setPanel] = useState<string | null>(null);
  useEffect(() => { setPanel(new URL(window.location.href).searchParams.get("panel")); }, []);
  if (panel === "cost") return <CostPanel />;
  if (panel === "ledger") return <LedgerPanel />;
  return <Presenter />;
}

/** Fact values from the evidence manifest via /api/court/steps. null = not reproduced, show no number. */
function useFactValues(): Record<string, FactValue | null> {
  const [v, setV] = useState<Record<string, FactValue | null>>({});
  useEffect(() => { fetch("/api/court/steps").then((r) => r.json()).then((d) => setV(d.values ?? {})).catch(() => {}); }, []);
  return v;
}
function shown(v: FactValue | null | undefined): string {
  return v ? ` Value: ${v.display}.` : " Value: not reproduced from the data, not shown.";
}

function Presenter() {
  const values = useFactValues();
  const { state, step, steps, act } = usePresenter();
  const motion = motionFor(step, state);
  return (
    <main>
      <p>Step {state.index + 1} of {steps.length} · {step.kind}{step.beat ? ` · beat ${step.beat}` : ""} · motion: {motion}
        {state.reduced_motion ? " (reduced motion on)" : ""}{state.finished ? " · end of sequence" : ""}</p>
      <h1>{step.title}</h1>
      <p><strong>{step.claim}</strong></p>

      {step.kind === "time_lapse" && (
        <p data-motion={motion}>{motion === "animated" ? "[time-lapse plays]" : "[static frame: six-month observation period]"}</p>
      )}

      {step.quotes.length > 0 && (
        <section>
          <h2>Memo evidence</h2>
          {step.quotes.map((q) => (
            <blockquote key={q.id}>
              <p>“{q.text}”</p>
              <cite>data/{q.file}, line {q.line_start}{q.line_end !== q.line_start ? `-${q.line_end}` : ""}</cite>
            </blockquote>
          ))}
        </section>
      )}

      {step.facts.length > 0 && (
        <section>
          <h2>Evidence facts</h2>
          <ul>
            {step.facts.map((id) => (
              <li key={id}><code>{id}</code>: {FACTS[id].title}. {FACTS[id].definition}<strong>{shown(values[id])}</strong> <em>{FACTS[id].caveat}</em></li>
            ))}
          </ul>
        </section>
      )}

      {step.opens.length > 0 && (
        <section>
          <h2>Opens</h2>
          {step.opens.map((o) => o.method === "GET"
            ? <p key={o.route}><a href={o.route} target="_blank" rel="noreferrer">{o.label} ({o.route})</a></p>
            : <PostButton key={o.route} route={o.route} label={o.label} />)}
        </section>
      )}

      {step.cast && <p>Cast: {step.cast.join(", ")}</p>}
      {step.labels.length > 0 && <ul>{step.labels.map((l) => <li key={l}>{l}</li>)}</ul>}
      {state.skipped.length > 0 && <p>Skipped: {state.skipped.join(", ")}</p>}

      <nav>
        <button onClick={() => act({ type: "back" })}>Back</button>
        <button onClick={() => act({ type: "next" })}>Next</button>
        <button onClick={() => act({ type: "skip" })}>Skip</button>
        <label><input type="checkbox" checked={state.reduced_motion}
          onChange={(e) => act({ type: "set_reduced_motion", value: e.target.checked })} /> Reduced motion</label>
        <button onClick={() => act({ type: "reset" })}>Restart</button>
      </nav>
    </main>
  );
}

function PostButton({ route, label }: { route: string; label: string }) {
  const [out, setOut] = useState<string>("");
  return (
    <p>
      <button onClick={async () => {
        const r = await fetch(route, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
        setOut(`${r.status} ${await r.text()}`.slice(0, 400));
      }}>{label} (POST {route})</button>
      {out && <pre>{out}</pre>}
    </p>
  );
}

function CostPanel() {
  const [term, setTerm] = useState(12);
  const [data, setData] = useState<{ cost: CostAssumption; evaluation: CostEvaluation; decision: CostDecision | null } | null>(null);
  const [msg, setMsg] = useState("");
  const load = async (t: number) => setData(await (await fetch(`/api/court/cost?term=${t}`)).json());
  useEffect(() => { load(term); }, [term]);
  const post = async (action: string) => {
    const r = await fetch("/api/court/cost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, term }) });
    const j = await r.json();
    setMsg(j.error ?? j.decision?.message ?? "Reset.");
    load(term);
  };
  if (!data) return <p>Loading…</p>;
  const e = data.evaluation;
  return (
    <main>
      <h1>Cost assumptions (estimates)</h1>
      <blockquote><p>“{QUOTES.no_investment_10k.text}”</p><cite>data/{QUOTES.no_investment_10k.file}, line {QUOTES.no_investment_10k.line_start}</cite></blockquote>
      <label>Term (months) <select value={term} onChange={(ev) => setTerm(Number(ev.target.value))}>
        {[6, 12, 24, 36].map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
      <table><tbody>
        {data.cost.lines.map((l) => (
          <tr key={l.id}><td>{l.label}</td><td>{l.kind}</td><td>{formatEuros(l.amount_cents)} HT (estimate)</td><td>{l.basis}</td></tr>
        ))}
        <tr><td>One-off</td><td /><td>{formatEuros(e.one_off_cents)}</td><td /></tr>
        <tr><td>Monthly × {e.term_months}</td><td /><td>{formatEuros(e.monthly_cents * e.term_months)}</td><td /></tr>
        <tr><td><strong>Total exposure</strong></td><td /><td><strong>{formatEuros(e.total_exposure_cents)}</strong></td><td>Threshold {formatEuros(e.threshold_cents)}</td></tr>
      </tbody></table>
      <ul>{e.labels.map((l) => <li key={l}>{l}</li>)}</ul>
      <button disabled={!e.allowed_actions.includes("approve")} onClick={() => post("approve")}>Approve internally</button>
      <button onClick={() => post("escalate")}>Escalate to administrator</button>
      <button onClick={() => post("reset")}>Reset (rehearsal)</button>
      <p>Decision: {data.decision ? `${data.decision.state} · ${data.decision.message}` : "none yet"}</p>
      {msg && <p>{msg}</p>}
      <p><a href="/present">Back to presenter</a></p>
    </main>
  );
}

function LedgerPanel() {
  const ids = ["scenario_1_32m", "unbilled_63k", "overdue_1_94m", "dv26_01439"] as const;
  const values = useFactValues();
  return (
    <main>
      <h1>Evidence ledger</h1>
      <section>
        <h2>Target (memo goal, not an outcome)</h2>
        <blockquote><p>“{QUOTES.break_even_1m.text}”</p><cite>data/{QUOTES.break_even_1m.file}, line {QUOTES.break_even_1m.line_start}</cite></blockquote>
      </section>
      <section>
        <h2>Evidence by category (not summed)</h2>
        <ul>{ids.map((id) => (
          <li key={id}><code>{id}</code> [{FACTS[id].category}]: {FACTS[id].definition}<strong>{shown(values[id])}</strong> <em>{FACTS[id].caveat}</em>
            {" "}Source: {FACTS[id].sources.map((s) => `${s.file}#${s.key}`).join(", ")}</li>
        ))}</ul>
        <p>Values come from the evidence manifest (web/data/evidence/manifest.json). They are separate categories and are not added together.</p>
      </section>
      <p><a href="/present">Back to presenter</a></p>
    </main>
  );
}
