import { useEffect, useState } from "react";
import { StillFace } from "./agent-face";
import type { FaceKey } from "./agent-mood";
import { useAiTeam } from "./ai-team";
import { eur } from "./backend/live";
import { go } from "./router";
import { useTeams } from "./teams-context";
import { Button } from "./ui";
import "./home-briefing.css";

// "Since this morning" on home: what each AI employee found on its own, from the live APIs. Every number comes from an
// API answer (billing candidates, waiting quotes, dispatch double bookings, parts stock match, engine-hire documents).

export const OPEN_APPROVALS = "brevane:open-approvals";

type Facts = {
  billing?: { visits: number; cents: number };
  quotes?: { count: number; cents: number };
  doubles?: { groups: number; jobs: number };
  parts?: { stuck: number; inStock: number };
  docs: Record<string, { id: string; title: string; summary: string }>;
};

const DOC_OF: Partial<Record<FaceKey, string>> = { warranty: "wd_warranty_claims", renewals: "wd_renewals_list" };

const getJson = (url: string) =>
  fetch(url, { credentials: "include", headers: { accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

export type BriefRow = { key: string; face: FaceKey; name: string; line: string; action: string; to: () => void; gap?: boolean };

/** One row per employee with a computed number; rows without an API answer are left out. */
export function briefRows(f: Facts, team: { id: string; face: FaceKey; name: string }[], partsHired: boolean, hire: () => void): BriefRow[] {
  const rows: BriefRow[] = [];
  if (f.billing && f.billing.visits > 0)
    rows.push({
      key: "billing",
      face: "billing",
      name: "Billing chaser",
      line: `Found ${f.billing.visits} finished visits nobody invoiced · ${eur(f.billing.cents)} excl. VAT`,
      action: "Open thread",
      to: () => go({ name: "job", id: "thread_billing" }),
    });
  if (f.quotes && f.quotes.count > 0)
    rows.push({
      key: "tom",
      face: "tom",
      name: "Tom",
      line: `Picked up ${f.quotes.count} quotes that were never sent · ${eur(f.quotes.cents)}`,
      action: "See quotes",
      to: () => go({ name: "quotes-waiting" }),
    });
  if (f.doubles && f.doubles.groups > 0)
    rows.push({
      key: "dispatch",
      face: "dispatch",
      name: "Dispatch",
      line: `Spotted ${f.doubles.groups} double bookings affecting ${f.doubles.jobs} jobs`,
      action: "Open thread",
      to: () => go({ name: "job", id: "thread_dispatch" }),
    });
  if (f.parts && f.parts.stuck > 0)
    rows.push(
      partsHired
        ? {
            key: "parts",
            face: "parts",
            name: "Parts coordinator",
            line: `Found ${f.parts.inStock} parts already in the building for ${f.parts.stuck} stuck jobs`,
            action: "Open thread",
            to: () => go({ name: "job", id: "thread_parts" }),
          }
        : {
            key: "parts",
            face: "parts",
            name: "Gap found",
            line: `${f.parts.stuck} jobs stuck on parts. Nobody owns this yet.`,
            action: "Create Parts coordinator",
            to: hire,
            gap: true,
          },
    );
  for (const e of team) {
    const doc = f.docs[e.face];
    if (!DOC_OF[e.face] || !doc) continue;
    rows.push({
      key: e.id,
      face: e.face,
      name: e.name,
      line: doc.summary || doc.title,
      action: "Open document",
      to: () => go({ name: "work-doc", id: doc.id }),
    });
  }
  return rows;
}

export function HomeBriefing(props: { partsHired: boolean | null; hire: () => void }) {
  const team = useAiTeam();
  const now = useTeams();
  const [facts, setFacts] = useState<Facts | null>(null);
  const extraKey = team
    .map((e) => e.face)
    .filter((f) => DOC_OF[f])
    .join(",");
  useEffect(() => {
    let live = true;
    const faces = extraKey ? (extraKey.split(",") as FaceKey[]) : [];
    void Promise.all([
      getJson("/api/billing/candidates?limit=1"),
      getJson("/api/quotes/waiting"),
      getJson("/api/dispatch"),
      getJson("/api/parts"),
      ...faces.map((f) => getJson(`/api/docs/${DOC_OF[f]}`)),
    ]).then(([b, q, d, p, ...docs]) => {
      if (!live) return;
      const out: Facts = { docs: {} };
      if (b?.counts && b?.totals) out.billing = { visits: b.counts.candidates, cents: b.totals.candidate_cents };
      if (q?.ok) out.quotes = { count: q.count, cents: q.total_cents };
      if (d?.double_bookings) out.doubles = { groups: d.double_bookings.groups, jobs: d.double_bookings.jobs };
      if (p && typeof p.awaiting_count === "number") out.parts = { stuck: p.awaiting_count, inStock: p.in_branch_stock_count };
      faces.forEach((f, i) => {
        const doc = docs[i]?.doc;
        if (doc) out.docs[f] = { id: doc.id, title: doc.title, summary: doc.summary };
      });
      setFacts(out);
    });
    return () => {
      live = false;
    };
  }, [extraKey]);
  const waiting = now?.reviews?.length ?? 0;
  const rows = facts ? briefRows(facts, team, props.partsHired === true, props.hire) : [];
  if (facts && rows.length === 0) return null;
  return (
    <section className="home-brief" aria-labelledby="home-brief-h" aria-busy={!facts}>
      <div className="home-brief-head">
        <h2 id="home-brief-h" className="team-section-title">
          Since this morning, without being asked
        </h2>
        {waiting > 0 && (
          <Button
            kind="primary"
            className="team-small"
            onClick={() => {
              window.dispatchEvent(new Event(OPEN_APPROVALS));
              document.querySelector('[aria-label="Waiting on your OK"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            Review all ({waiting})
          </Button>
        )}
      </div>
      {!facts && <p className="home-brief-wait">Checking what the team found…</p>}
      <ul className="home-brief-list">
        {rows.map((r) => (
          <li key={r.key} className={`home-brief-row${r.gap ? " home-brief-gap" : ""}`}>
            <span className="home-brief-face" aria-hidden="true">
              <StillFace face={r.face} size={36} />
            </span>
            <span className="home-brief-text">
              <span className="home-brief-who">{r.name}</span>
              <span className="home-brief-line">{r.line}</span>
            </span>
            <Button kind={r.gap ? "primary" : "secondary"} className="team-small" onClick={r.to} disabled={r.gap && props.partsHired === null}>
              {r.action}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
