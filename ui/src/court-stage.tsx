import { useEffect, useRef, useState } from "react";
import { CourtFace } from "./court-face";
import { MEMO_NAME, PIECES } from "./court-pieces";
import "./court.css";

// The court scene (/court): the bench, five pieces revealed one at a time, then the plan accepted.
// The clerk console (/clerk) drives it through /api/court/state; this screen polls that state every second.

type Stage = { piece: number; mode: "scene" | "live"; lapse: number; hire: number; rev: number };
const ACCEPTED = 6;
const EMPTY: Stage = { piece: 0, mode: "scene", lapse: 0, hire: 0, rev: 0 };

function roomCode(): string {
  try {
    const saved = localStorage.getItem("court:code");
    if (saved && /^[0-9]{4}$/.test(saved)) return saved;
    const code = String(Math.floor(1000 + Math.random() * 9000));
    localStorage.setItem("court:code", code);
    return code;
  } catch {
    return String(Math.floor(1000 + Math.random() * 9000));
  }
}

/** True for a clerk action from the last `ms`, so an old action does not replay when the screen reloads. */
const fresh = (at: number, ms: number) => at > 0 && Date.now() - at < ms;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A short stamp: a low thump and a click of noise, made with the Web Audio API. Silent until the first click or key.
let audio: AudioContext | null = null;
function unlockAudio() {
  if (!audio) audio = new AudioContext();
  void audio.resume();
}
function stampSound(big = false) {
  const ctx = audio;
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(big ? 120 : 160, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  gain.gain.setValueAtTime(big ? 0.9 : 0.6, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.26);
  const len = Math.floor(ctx.sampleRate * 0.05);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const noise = ctx.createBufferSource();
  const ng = ctx.createGain();
  ng.gain.value = 0.35;
  noise.buffer = buf;
  noise.connect(ng).connect(ctx.destination);
  noise.start(t);
}

function useStage(code: string): Stage {
  const [s, setS] = useState<Stage>(EMPTY);
  useEffect(() => {
    let live = true;
    const tick = async () => {
      try {
        const r = await fetch(`/api/court/state?code=${code}`, { cache: "no-store" });
        if (r.ok && live) {
          const { state } = (await r.json()) as { state: Stage };
          setS((old) => (old.rev === state.rev && old.piece === state.piece ? old : state));
        }
      } catch {
        // The next poll tries again.
      }
    };
    void tick();
    const id = setInterval(tick, 1000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [code]);
  return s;
}

const BENCH = [
  { who: "dorval" as const, name: "L'Administratrice Dorval" },
  { who: "presidente" as const, name: "La Présidente" },
  { who: "tribunal" as const, name: "Le Tribunal" },
];

export function CourtStage() {
  const [code] = useState(roomCode);
  const stage = useStage(code);
  const [sound, setSound] = useState(false);
  const shown = useRef(stage.piece);

  useEffect(() => {
    const on = () => {
      unlockAudio();
      setSound(true);
    };
    addEventListener("pointerdown", on, { once: true });
    addEventListener("keydown", on, { once: true });
    return () => {
      removeEventListener("pointerdown", on);
      removeEventListener("keydown", on);
    };
  }, []);

  useEffect(() => {
    if (stage.piece > shown.current) stampSound(stage.piece === ACCEPTED);
    shown.current = stage.piece;
  }, [stage.piece]);

  return (
    <div className="court" data-reduced={reducedMotion() ? "" : undefined}>
      <header className="court-top">
        <span className="court-seal">Tribunal de commerce · Safeguard plan</span>
        <span className="court-code">
          Clerk code <strong>{code}</strong>
          {!sound && <em> · click once for sound</em>}
        </span>
      </header>

      <section className="court-bench" aria-label="The bench">
        {BENCH.map((b) => (
          <figure key={b.who} className={`court-seat court-seat-${b.who}`}>
            <CourtFace who={b.who} label={b.name} size={b.who === "presidente" ? 150 : 120} />
            <figcaption className="court-plate">{b.name}</figcaption>
          </figure>
        ))}
        <div className="court-desk" aria-hidden="true" />
      </section>

      <section className="court-pieces" aria-label="Pieces">
        {PIECES.map((p) => {
          const open = stage.piece >= p.n;
          return (
            <article key={p.n} className="court-piece" data-open={open ? "" : undefined} aria-hidden={!open}>
              {open ? (
                <>
                  <h2>PIÈCE Nº {p.n}</h2>
                  <h3>{p.title}</h3>
                  {p.quotes.map((q) => (
                    <blockquote key={q.text}>
                      “{q.text}”
                      <cite>
                        {MEMO_NAME[q.doc]}, line {q.line}
                      </cite>
                    </blockquote>
                  ))}
                  <p className="court-answer">{p.answer}</p>
                  <a className="court-link" href={p.href} target="_blank" rel="noreferrer">
                    {p.linkLabel} →
                  </a>
                  <span className="court-stamp" aria-hidden="true">
                    REÇU
                  </span>
                </>
              ) : (
                <span className="court-slot">PIÈCE Nº {p.n}</span>
              )}
            </article>
          );
        })}
      </section>

      {stage.piece >= ACCEPTED && (
        <div className="court-accepted" role="status">
          <span>PLAN ACCEPTÉ</span>
        </div>
      )}
      {fresh(stage.lapse, 30000) && <TimeLapse key={stage.lapse} />}
      {fresh(stage.hire, 20000) && <HireCard key={stage.hire} />}
      {stage.mode === "live" && <iframe className="court-live" src="/" title="Kaoly, live" />}
    </div>
  );
}

// --- Time-lapse: real events from the event store, replayed in order. ---

type FeedEvent = { id: string; ts: string; actor: string; kind: string };
type LedgerRow = { ts: string; category: "pipeline" | "billable_candidate"; amount_cents: number };

const START = Date.parse("2026-10-14T00:00:00");
const RUN_MS = 14000;
const NAME: Record<string, string> = {
  emp_tom_01: "Tom",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
  emp_parts_01: "Parts coordinator",
};
const DID: Record<string, string> = {
  request_received: "took a request",
  record_created: "opened a job",
  data_consulted: "checked the records",
  missing_info: "asked for a missing detail",
  chase_sent: "sent a chaser",
  reply_attached: "filed a reply",
  draft_ready: "drafted a quote",
  approved: "got a yes from a person",
  rejected: "got a no from a person",
  sent: "sent a quote",
  accepted: "won a job",
  booked: "booked a visit",
  invoice_drafted: "drafted an invoice",
  reminder_drafted: "drafted a reminder",
  handoff: "passed a job on",
  hired: "joined the team",
  note: "added a note",
};

const eur = (cents: number) => `€${Math.round(cents / 100).toLocaleString("en-GB")}`;
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function TimeLapse() {
  const [data, setData] = useState<{ events: FeedEvent[]; ledger: LedgerRow[] } | null>(null);
  const [p, setP] = useState(0); // 0..1 progress
  const [gone, setGone] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetch("/api/feed?limit=500").then((r) => r.json() as Promise<{ events: FeedEvent[] }>),
      fetch("/api/court/lapse").then((r) => r.json() as Promise<{ ledger: LedgerRow[] }>),
    ])
      .then(([f, l]) =>
        setData({ events: [...f.events].sort((a, b) => a.ts.localeCompare(b.ts)), ledger: l.ledger }),
      )
      .catch(() => setData({ events: [], ledger: [] }));
  }, []);

  useEffect(() => {
    if (!data) return;
    if (reducedMotion()) {
      setP(1);
    } else {
      const t0 = performance.now();
      let raf = 0;
      const step = () => {
        const q = Math.min(1, (performance.now() - t0) / RUN_MS);
        setP(q);
        if (q < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      const end = setTimeout(() => setGone(true), RUN_MS + 5000);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(end);
      };
    }
    const end = setTimeout(() => setGone(true), 6000);
    return () => clearTimeout(end);
  }, [data]);

  if (!data || gone) return null;
  const now = Date.now();
  const times = [...data.events.map((e) => Date.parse(e.ts)), ...data.ledger.map((l) => Date.parse(l.ts))];
  const first = times.length ? Math.min(...times) : now;
  const todayStart = new Date(new Date().toDateString()).getTime();
  // With no event before today, the dates run to today first, then today's own events replay, faster than real time.
  const compressed = first >= todayStart;
  const SPLIT = 0.3;
  const at = compressed
    ? p < SPLIT
      ? START + (todayStart - START) * (p / SPLIT)
      : first + (Math.max(...times, first) - first) * ((p - SPLIT) / (1 - SPLIT))
    : START + (now - START) * p;
  const passed = data.events.filter((e) => Date.parse(e.ts) <= at && (!compressed || p >= SPLIT));
  const sum = (c: LedgerRow["category"]) =>
    data.ledger.filter((l) => l.category === c && Date.parse(l.ts) <= at && (!compressed || p >= SPLIT)).reduce((n, l) => n + l.amount_cents, 0);
  const hires = passed.filter((e) => e.kind === "hired");
  return (
    <div className="court-lapse" role="status">
      <div className="court-lapse-date">{day(Math.min(at, now))}</div>
      {compressed && p >= SPLIT && data.events.length > 0 && <div className="court-lapse-note">Today's events, replayed fast</div>}
      <div className="court-lapse-counter">
        <div>
          <strong>{eur(sum("pipeline"))}</strong> in quotes approved
        </div>
        <div>
          <strong>{eur(sum("billable_candidate"))}</strong> in missed invoices found
        </div>
      </div>
      <div className="court-lapse-hires">
        {hires.map((h) => (
          <span key={h.id} className="court-hire-chip">
            {NAME[h.actor] ?? "New team member"} joined
          </span>
        ))}
      </div>
      <ol className="court-lapse-feed">
        {passed.slice(-5).map((e) => (
          <li key={e.id}>
            <time>{compressed ? clock(Date.parse(e.ts)) : day(Date.parse(e.ts))}</time> {NAME[e.actor] ?? "The team"}{" "}
            {DID[e.kind] ?? "did some work"}
          </li>
        ))}
      </ol>
      {data.events.length === 0 && <p className="court-lapse-note">No events yet.</p>}
    </div>
  );
}

function HireCard() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGone(true), 15000);
    return () => clearTimeout(t);
  }, []);
  if (gone) return null;
  return (
    <div className="court-hire" role="status">
      <h2>New hire: Parts coordinator</h2>
      <p>
        <strong>43</strong> jobs stuck waiting for parts.
      </p>
      <p>
        For <strong>15</strong> of them, the part is already in the building.
      </p>
      <p className="court-hire-small">Software, not a new person. Headcount unchanged.</p>
    </div>
  );
}
