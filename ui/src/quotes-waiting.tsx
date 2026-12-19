import { useEffect, useMemo, useState } from "react";
import { StillFace } from "./agent-face";
import { eur, rememberCase } from "./backend/live";
import { go } from "./router";
import { Section } from "./shell";
import { Button } from "./ui";
import "./team-page.css";
import "./employee-page.css";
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

const WARM_AFTER_DAYS = 21;

const dateEn = (d: string | null) =>
  d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Unknown";

function AgeChip({ days }: { days: number | null }) {
  if (days === null) return <span className="team-feed-chip">Age unknown</span>;
  return (
    <span className="team-feed-chip" data-chip={days > WARM_AFTER_DAYS ? "asked" : undefined}>
      {days} {days === 1 ? "day" : "days"}
    </span>
  );
}

export function QuotesWaiting() {
  const [data, setData] = useState<{ quotes: Waiting[]; count: number; total_cents: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/quotes/waiting", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch(() => setProblem("The quote list did not load. Try again in a moment."));
  }, []);

  const view = useMemo(() => {
    if (!data || data.quotes.length === 0) return null;
    const age = (q: Waiting) => q.age_days ?? -1;
    const oldest = data.quotes.reduce((a, b) => (age(b) > age(a) ? b : a));
    const featured = data.quotes.find((q) => q.showcase) ?? oldest;
    const groups = new Map<string, Waiting[]>();
    for (const q of data.quotes) {
      if (q.id === featured.id) continue;
      groups.set(q.work_type_label, [...(groups.get(q.work_type_label) ?? []), q]);
    }
    const sum = (qs: Waiting[]) => qs.reduce((s, q) => s + q.value_cents, 0);
    const grouped = [...groups.entries()]
      .map(([label, qs]) => ({ label, quotes: qs.sort((a, b) => b.value_cents - a.value_cents), total: sum(qs) }))
      .sort((a, b) => b.total - a.total);
    return { featured, oldestDays: oldest.age_days, grouped };
  }, [data]);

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

  return (
    <Section title="Quotes waiting" bare>
      <div className="team-page waiting-page">
        <header className="emp-head waiting-head">
          <span className="waiting-face">
            <StillFace face="tom" size={72} />
          </span>
          <div className="emp-head-text">
            <p className="emp-role">Tom · Repair quotes</p>
            <h1 className="team-page-title emp-name">
              {data ? `${data.count} quotes nobody sent` : "Quotes nobody sent"}
            </h1>
            {data && (
              <p className="emp-does">
                {eur(data.total_cents)} drafted, before VAT. Pick one and Tom gets it ready for your OK.
              </p>
            )}
          </div>
        </header>

        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {!data && !problem && <p className="empty">Loading…</p>}

        {data && view && (
          <>
            <section className="team-counter waiting-stats" aria-label="Quotes nobody sent, in numbers">
              <span className="team-counter-stat">
                <span className="team-counter-value">{data.count}</span>
                <span className="team-counter-label">quotes</span>
              </span>
              <span className="team-counter-stat">
                <span className="team-counter-value">{eur(data.total_cents)}</span>
                <span className="team-counter-label">drafted</span>
              </span>
              <span className="team-counter-stat">
                <span className="team-counter-value">{view.oldestDays === null ? "Unknown" : `${view.oldestDays} days`}</span>
                <span className="team-counter-label">oldest</span>
              </span>
            </section>

            <section className="waiting-featured" aria-labelledby="waiting-featured-h">
              <div className="waiting-featured-text">
                <span className="waiting-kicker">Waiting longest</span>
                <h2 id="waiting-featured-h" className="waiting-featured-title">
                  {view.featured.work_type_label}
                </h2>
                <p className="waiting-featured-meta">
                  {view.featured.branch_label} · asked {dateEn(view.featured.requested)} <AgeChip days={view.featured.age_days} />
                </p>
              </div>
              <div className="waiting-featured-side">
                <span className="waiting-featured-value">{eur(view.featured.value_cents)}</span>
                <Button kind="primary" disabled={busy !== null} onClick={() => void work(view.featured.id)}>
                  {busy === view.featured.id ? "Starting…" : "Let Tom work this one"}
                </Button>
              </div>
            </section>

            <section className="waiting-groups" aria-labelledby="waiting-rest-h">
              <h2 id="waiting-rest-h" className="team-section-title">
                The other {data.count - 1}<span className="team-count"> • by job type, biggest first</span>
              </h2>
              {view.grouped.map((g) => (
                <details className="waiting-group" key={g.label} open>
                  <summary className="waiting-group-head">
                    <span className="waiting-group-name">
                      {g.label} <span className="team-count">({g.quotes.length})</span>
                    </span>
                    <span className="waiting-group-total">{eur(g.total)}</span>
                  </summary>
                  <ul className="waiting-rows">
                    {g.quotes.map((q) => (
                      <li className="waiting-row" key={q.id}>
                        <span className="waiting-row-where">
                          {q.branch_label}
                          <span className="waiting-row-date">asked {dateEn(q.requested)}</span>
                        </span>
                        <AgeChip days={q.age_days} />
                        <span className="waiting-row-value">{eur(q.value_cents)}</span>
                        <Button
                          kind="text"
                          className="team-small team-plain waiting-row-act"
                          disabled={busy !== null}
                          onClick={() => void work(q.id)}
                        >
                          {busy === q.id ? "Starting…" : "Let Tom work it →"}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </section>
          </>
        )}
      </div>
    </Section>
  );
}
