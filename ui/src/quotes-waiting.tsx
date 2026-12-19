import { useEffect, useMemo, useState } from "react";
import { eur, rememberCase } from "./backend/live";
import { go } from "./router";
import { Section } from "./shell";
import { Button } from "./ui";
import "./team-page.css";
import "./quotes-waiting.css";

// Quotes that were drafted and never sent, from the company's own quote file. A judge picks one and Tom works it.

interface Waiting {
  id: string;
  branch_label: string;
  work_type_label: string;
  requested: string | null;
  age_days: number | null;
  value_cents: number;
  showcase: boolean;
}
type SortKey = "value" | "age";

const dateEn = (d: string | null) =>
  d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Unknown";

export function QuotesWaiting() {
  const [data, setData] = useState<{ quotes: Waiting[]; count: number; total_cents: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "value", desc: true });
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/quotes/waiting", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch(() => setProblem("The quote list did not load. Try again in a moment."));
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const val = (q: Waiting) => (sort.key === "value" ? q.value_cents : (q.age_days ?? 0));
    const rest = data.quotes.filter((q) => !q.showcase).sort((a, b) => (sort.desc ? val(b) - val(a) : val(a) - val(b)));
    return [...data.quotes.filter((q) => q.showcase), ...rest];
  }, [data, sort]);

  async function work(id: string) {
    setBusy(id);
    setProblem(null);
    try {
      const res = await fetch(`/api/quotes/waiting/${encodeURIComponent(id)}/work`, {
        method: "POST",
        credentials: "include",
        headers: { accept: "application/json" },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.case_id) throw new Error(json.error ?? "failed");
      rememberCase(String(json.case_id));
      go({ name: "job", id: String(json.case_id) });
    } catch {
      setProblem("Tom could not start on this quote. Try again in a moment.");
      setBusy(null);
    }
  }

  function header(key: SortKey, label: string) {
    const on = sort.key === key;
    return (
      <th scope="col" aria-sort={on ? (sort.desc ? "descending" : "ascending") : "none"}>
        <button
          type="button"
          className="waiting-sort"
          onClick={() => setSort({ key, desc: on ? !sort.desc : true })}
        >
          {label}
          {on ? (sort.desc ? " ↓" : " ↑") : ""}
        </button>
      </th>
    );
  }

  return (
    <Section title="Quotes waiting" bare>
      <div className="team-page waiting-page">
        <h1 className="team-page-title">
          {data
            ? `${data.count} quotes were drafted and never sent · ${eur(data.total_cents)} face value`
            : "Quotes waiting"}
        </h1>
        <p className="team-lede">
          Face value is the drafted price before VAT, not money in the bank. Pick one: Tom reviews it, lists what is
          missing and puts it in your approvals at its original price.
        </p>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {!data && !problem && <p className="empty">Loading…</p>}
        {data && (
          <table className="team-table waiting-table">
            <thead>
              <tr>
                <th scope="col">Job</th>
                <th scope="col">Asked for</th>
                {header("age", "Waiting")}
                {header("value", "Value")}
                <th scope="col">
                  <span className="visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => (
                <tr key={q.id} className={q.showcase ? "waiting-showcase" : undefined}>
                  <td>
                    {q.showcase && <span className="waiting-pin">Showcase</span>}
                    <span className="waiting-work">{q.work_type_label}</span>
                    <span className="waiting-branch">{q.branch_label}</span>
                  </td>
                  <td>{dateEn(q.requested)}</td>
                  <td>{q.age_days === null ? "Unknown" : `${q.age_days} days`}</td>
                  <td className="waiting-value">{eur(q.value_cents)}</td>
                  <td className="waiting-act">
                    <Button
                      kind={q.showcase ? "primary" : "secondary"}
                      disabled={busy !== null}
                      onClick={() => void work(q.id)}
                    >
                      {busy === q.id ? "Starting…" : "Let Tom work this one"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Section>
  );
}
