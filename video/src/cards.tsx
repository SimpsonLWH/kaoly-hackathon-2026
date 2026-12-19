import type { CSSProperties, ReactNode } from "react";
import { FACE_COLOR, FACE_OF, StillFace, type FaceKey } from "./face";
import { agents, billEverything, eur, fact, humans, n, parts, quote, waiting } from "./data";

// The product's cards, rebuilt from ui/src with the same tokens and shapes, at video scale. Text is short and plain.

const DUTY: Record<FaceKey, string> = {
  tom: "Prepares repair quotes for a person to approve.",
  billing: "Finds unbilled work and overdue invoices.",
  dispatch: "Books accepted jobs with the right technician.",
  parts: "Finds parts already in the building.",
};

export function AgentCard({ id, glow = 0, style }: { id: string; glow?: number; style?: CSSProperties }) {
  const a = agents.find((e) => e.id === id)!;
  const face = FACE_OF[id];
  return (
    <div className="chart-card chart-card-agent" style={{ ["--accent" as string]: FACE_COLOR[face], width: 440, height: 240, ...style, boxShadow: glow ? `0 0 0 ${10 * glow}px color-mix(in srgb, ${FACE_COLOR[face]} 22%, transparent), 0 8px 40px color-mix(in srgb, ${FACE_COLOR[face]} ${40 * glow}%, transparent)` : undefined }}>
      <div className="chart-card-main" style={{ padding: 22, gap: 20 }}>
        <span className="chart-mark-tile" style={{ width: 96, height: 96, borderRadius: 22 }}>
          <StillFace face={face} size={76} />
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ font: "600 30px/1.15 var(--font)" }}>{a.name}</div>
          <div style={{ font: "500 20px/1.3 var(--font)", color: FACE_COLOR[face], marginTop: 4 }}>{a.role === a.name ? "AI employee" : a.role}</div>
        </div>
      </div>
      <div style={{ padding: "12px 22px 14px", font: "400 19px/1.35 var(--font)", color: "var(--text-secondary)" }}>{DUTY[face]}</div>
    </div>
  );
}

export function TeamCards() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 440px)", gap: 28 }}>
      {agents.map((a) => (
        <AgentCard key={a.id} id={a.id} />
      ))}
    </div>
  );
}

// Org chart: every person as a dot under their team, the AI employees in place beside the team they help.
const TEAM_ORDER = ["Direction", "Commerce", "Service client", "Technique", "Installation", "Planification", "Logistique", "Finance", "Bureau d'études", "RH", "Informatique", "Qualité"];
const TEAM_EN: Record<string, string> = {
  Direction: "Leadership", Commerce: "Sales", "Service client": "Customer service", Technique: "Technicians", Installation: "Installation",
  Planification: "Planning", Logistique: "Logistics", Finance: "Finance", "Bureau d'études": "Engineering", RH: "People", Informatique: "IT", Qualité: "Quality",
};
const AI_TEAM: Record<string, FaceKey> = { Commerce: "tom", Finance: "billing", Planification: "dispatch", Logistique: "parts" };

export function OrgChart({ glow = 1, reveal = 1 }: { glow?: number; reveal?: number }) {
  const teams = TEAM_ORDER.map((t) => ({ t, people: humans.filter((h) => h.service === t) })).filter((x) => x.people.length);
  let shown = 0;
  const limit = Math.round(humans.length * reveal);
  return (
    <div style={{ width: 1720 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 28, marginBottom: 34 }}>
        <div style={{ font: "600 56px/1 var(--font)" }}>{n(humans.length)} people</div>
        <div style={{ font: "500 30px/1 var(--font)", color: "var(--text-secondary)" }}>+ {agents.length} AI employees · headcount unchanged</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 20 }}>
        {teams.map(({ t, people }) => {
          const ai = AI_TEAM[t];
          return (
            <div key={t} className="card" style={{ padding: 18, borderRadius: 18, boxShadow: "0 1px 2px rgb(0 0 0 / 0.04)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", font: "600 21px/1.2 var(--font)", marginBottom: 12 }}>
                <span>{TEAM_EN[t]}</span>
                <span style={{ color: "var(--text-tertiary)", fontWeight: 500 }}>{people.length}</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {people.map((p) => {
                  shown += 1;
                  const on = shown <= limit;
                  return <span key={p.id} style={{ width: 20, height: 20, borderRadius: 99, background: "var(--surface-raised)", border: "1px solid var(--line-hover)", opacity: on ? 1 : 0, transform: `scale(${on ? 1 : 0.4})` }} />;
                })}
              </div>
              {ai && (
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14, padding: "8px 10px", borderRadius: 14, background: `color-mix(in srgb, ${FACE_COLOR[ai]} 10%, #fff)`, border: `1px solid color-mix(in srgb, ${FACE_COLOR[ai]} 35%, transparent)`, boxShadow: `0 0 ${36 * glow}px color-mix(in srgb, ${FACE_COLOR[ai]} ${55 * glow}%, transparent)`, opacity: glow > 0 ? 1 : 0 }}>
                  <StillFace face={ai} size={44} />
                  <span style={{ font: "600 19px/1.2 var(--font)" }}>{agents.find((a) => FACE_OF[a.id] === ai)!.name}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const visits = Number(/over (\d+) similar visits/.exec(quote.lines.map((l) => l.label).join(" "))?.[1] ?? 0);
const LINE_EN = ["Travel, flat fee", "Labour, 1.5 h", "Door seal"];

export function QuoteCard({ approved = 0, lines = 3 }: { approved?: number; lines?: number }) {
  return (
    <div className="card" style={{ width: 860, padding: 40, borderRadius: 28 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <StillFace face="tom" size={64} />
        <div>
          <div style={{ font: "600 30px/1.2 var(--font)" }}>Repair quote · freezer cold room</div>
          <div style={{ font: "400 20px/1.3 var(--font)", color: "var(--text-tertiary)" }}>Prepared by Tom · checked by a person</div>
        </div>
      </div>
      <div style={{ marginTop: 30, borderTop: "1px solid var(--line-hairline)" }}>
        {quote.lines.slice(0, lines).map((l, i) => (
          <div key={l.label} style={{ display: "flex", justifyContent: "space-between", padding: "16px 0", borderBottom: "1px solid var(--line-hairline)", font: "400 24px/1.3 var(--font)" }}>
            <span>{LINE_EN[i] ?? l.label}</span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{eur(Math.round(l.qty * l.unit_cents))}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 22 }}>
        <span style={{ font: "500 22px/1 var(--font)", color: "var(--text-secondary)" }}>Total excl. VAT</span>
        <span style={{ font: "600 64px/1 var(--font)", fontVariantNumeric: "tabular-nums" }}>{eur(quote.valueCents)}</span>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 24, flexWrap: "wrap" }}>
        <span className="chip" style={{ fontSize: 19 }}>2026 rate card</span>
        <span className="chip" style={{ fontSize: 19 }}>{n(visits)} past visits</span>
        <span className="chip" style={{ fontSize: 19 }}>Parts catalogue</span>
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 30 }}>
        <span className="btn btn-primary" style={{ fontSize: 24, flex: 1, transform: `scale(${1 - 0.04 * Math.sin(Math.PI * Math.min(1, approved * 2))})`, background: approved >= 1 ? "#2f7a3b" : undefined }}>
          {approved >= 1 ? "Approved" : "Approve"}
        </span>
        <span className="btn btn-ghost" style={{ fontSize: 24 }}>Edit</span>
      </div>
    </div>
  );
}

export function ApprovalCard() {
  const s = waiting.showcase;
  return (
    <div className="card" style={{ width: 860, padding: 40, borderRadius: 28 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <span className="chip" style={{ fontSize: 18, background: "var(--accent-needs-you)", color: "var(--text-on-amber)" }}>Needs you</span>
        <span style={{ font: "500 20px/1 var(--font)", color: "var(--text-tertiary)" }}>{s.ageDays} days old</span>
      </div>
      <div style={{ font: "600 44px/1.15 var(--font)", marginTop: 22 }}>Send this {s.ageDays}-day-old quote</div>
      <div style={{ font: "400 24px/1.35 var(--font)", color: "var(--text-secondary)", marginTop: 10 }}>{s.work}</div>
      <div style={{ font: "600 72px/1 var(--font)", marginTop: 28, fontVariantNumeric: "tabular-nums" }}>{eur(s.valueCents)}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 32 }}>
        <StillFace face="tom" size={52} />
        <span style={{ font: "400 21px/1.3 var(--font)", color: "var(--text-secondary)", flex: 1 }}>Tom checked the price. Nothing goes out until you approve.</span>
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 28 }}>
        <span className="btn btn-primary" style={{ fontSize: 24, flex: 1 }}>Approve</span>
        <span className="btn btn-ghost" style={{ fontSize: 24 }}>Not now</span>
      </div>
    </div>
  );
}

// Court pieces: memo wording copied from ui/src/court-pieces.ts.
export const PIECES = [
  { n: 1, title: "Return to break-even", quote: "roughly €1M better net result per year", cite: "Board minutes, 19 November 2026" },
  { n: 2, title: "Cash early", quote: "cash generated as early as the first half", cite: "CEO memo, 15 October 2026" },
  { n: 3, title: "No hiring, no firing, no temps", quote: "No hiring, no replacing departing employees, no additional temp workers", cite: "CEO memo, 15 October 2026" },
  { n: 4, title: "No investment over €10k", quote: "No investment above €10k without her approval.", cite: "CEO memo, 15 October 2026" },
  { n: 5, title: "Stop losing money we earn", quote: "We will therefore have to stop losing the money we already earn.", cite: "CEO memo, 15 October 2026" },
];

export function CourtPiece({ p, width = 480, style }: { p: (typeof PIECES)[number]; width?: number; style?: CSSProperties }) {
  return (
    <div className="court-piece" style={{ width, minHeight: width * 0.62, ...style }}>
      <h2>PIÈCE {p.n}</h2>
      <h3>{p.title}</h3>
      <blockquote>
        “{p.quote}”<cite>{p.cite}</cite>
      </blockquote>
    </div>
  );
}

export function CourtSet() {
  return (
    <div style={{ display: "flex", gap: 28, alignItems: "flex-start" }}>
      {PIECES.slice(2, 5).map((p, i) => (
        <CourtPiece key={p.n} p={p} style={{ transform: `rotate(${[-2.5, 1, 2.5][i]}deg) translateY(${[20, 0, 30][i]}px)` }} />
      ))}
    </div>
  );
}

export function WikiCard() {
  const amount = /€[\d,]+\.\d\d/.exec(billEverything.finding)?.[0] ?? "";
  const count = /^(\d+)/.exec(billEverything.finding)?.[1] ?? "";
  return (
    <div className="card" style={{ width: 1180, padding: 44, borderRadius: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ font: "600 40px/1.15 var(--font)" }}>Do we bill everything?</div>
        <span className="chip" style={{ fontSize: 20, background: "#f6dcd6", color: "#8a2b1a" }}>Contradicted</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28, marginTop: 30 }}>
        <div style={{ padding: 28, borderRadius: 20, background: "var(--surface-sheet)" }}>
          <div style={{ font: "500 19px/1 var(--font)", color: "var(--text-tertiary)", letterSpacing: "0.08em" }}>SAID · CEO INTERVIEW</div>
          <div style={{ font: "400 30px/1.3 var(--font-serif, Georgia, serif)", fontStyle: "italic", marginTop: 16 }}>“I'm sure we bill everything we do.”</div>
        </div>
        <div style={{ padding: 28, borderRadius: 20, background: "color-mix(in srgb, #f2603a 8%, #fff)" }}>
          <div style={{ font: "500 19px/1 var(--font)", color: "var(--text-tertiary)", letterSpacing: "0.08em" }}>DATA · PARIS VISITS</div>
          <div style={{ font: "600 52px/1.1 var(--font)", marginTop: 14 }}>{count} visits</div>
          <div style={{ font: "500 28px/1.3 var(--font)", marginTop: 6 }}>{amount} excl. VAT, no invoice</div>
        </div>
      </div>
    </div>
  );
}

export function EmailThread() {
  const row = (who: ReactNode, name: string, meta: string, body: ReactNode) => (
    <div style={{ display: "flex", gap: 20, padding: "26px 0", borderBottom: "1px solid var(--line-hairline)" }}>
      {who}
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ font: "600 24px/1.2 var(--font)" }}>{name}</span>
          <span style={{ font: "400 18px/1.2 var(--font)", color: "var(--text-tertiary)" }}>{meta}</span>
        </div>
        <div style={{ font: "400 23px/1.45 var(--font)", color: "var(--text-secondary)", marginTop: 8 }}>{body}</div>
      </div>
    </div>
  );
  return (
    <div className="card" style={{ width: 1180, padding: "30px 44px", borderRadius: 28 }}>
      <div style={{ font: "600 34px/1.2 var(--font)" }}>Repair quote please</div>
      <div style={{ font: "400 20px/1.3 var(--font)", color: "var(--text-tertiary)", marginTop: 6 }}>Cc tom@brevane.pemblo.com</div>
      {row(<span style={{ width: 64, height: 64, borderRadius: 99, background: "var(--surface-raised)", display: "grid", placeItems: "center", font: "600 24px var(--font)" }}>C</span>, "Customer", "12:51", quote.request)}
      {row(<StillFace face="tom" size={64} />, "Tom", "Reply on the same thread", (
        <>
          Here is your quote. The total excluding VAT is {eur(quote.valueCents)}. To accept, reply “I accept”.
          <div style={{ display: "flex", width: "fit-content", alignItems: "center", gap: 10, marginTop: 14, padding: "10px 16px", borderRadius: 12, border: "1px solid var(--line-hover)", font: "500 20px var(--font)", color: "var(--text-primary)" }}>PDF · Repair quote</div>
        </>
      ))}
    </div>
  );
}

export function Bottlenecks() {
  const overdue = fact("overdue_1_94m").value as number;
  const items = [
    { big: `${parts.awaiting} jobs`, line: "stuck waiting on a part", sub: `${parts.inStock} have the part in the building`, face: "parts" as FaceKey },
    { big: `€${(overdue / 1e8).toFixed(2)}M`, line: "overdue", sub: "already billed, not paid", face: "billing" as FaceKey },
    { big: `${waiting.count} quotes`, line: "never sent", sub: `${eur(waiting.totalCents)} face value`, face: "tom" as FaceKey },
  ];
  return (
    <div style={{ display: "flex", gap: 28 }}>
      {items.map((it) => (
        <div key={it.big} className="card" style={{ width: 500, padding: 36, borderRadius: 26 }}>
          <StillFace face={it.face} size={60} />
          <div style={{ font: "600 64px/1 var(--font)", marginTop: 26 }}>{it.big}</div>
          <div style={{ font: "500 28px/1.2 var(--font)", marginTop: 10 }}>{it.line}</div>
          <div style={{ font: "400 21px/1.35 var(--font)", color: "var(--text-tertiary)", marginTop: 10 }}>{it.sub}</div>
        </div>
      ))}
    </div>
  );
}
