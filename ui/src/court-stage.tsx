import { memo, useEffect, useRef, useState } from "react";
import { CourtFace } from "./court-face";
import { CASES, EMPTY, type StageState as Stage } from "./court-cases";
import { MEMO_NAME, PIECES } from "./court-pieces";
import "./court.css";

// The court scene (/court): the bench, five pieces revealed one at a time, then the plan accepted.
// The clerk console (/clerk) drives it through /api/court/state.

const ACCEPTED = 6;

// The clerk preview iframe loads /court?preview=1: it mirrors the stage but never repeats its clicks.
const PREVIEW = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");

function roomCode(): string {
  const previewCode = window.frameElement?.getAttribute("data-clerk-code");
  if (previewCode && /^\d{4}$/.test(previewCode)) return previewCode;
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
          setS((old) => (old.rev >= state.rev ? old : state));
        }
      } catch {
        // The next poll tries again.
      }
    };
    void tick();
    const id = setInterval(tick, 350);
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
      {!PREVIEW && stage.demo === 0 && stage.mode === "scene" && (
        <iframe className="court-warm" src="/home" title="" aria-hidden="true" tabIndex={-1} />
      )}
      {stage.demo > 0 ? <LiveDemo key={stage.demo} stage={stage} /> :
        stage.mode === "live" && <LiveBrowser stage={stage} code={code} />}
    </div>
  );
}

const normalize = (text: string | null) => (text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

function runOp(doc: Document, op: Stage["op"], text: string) {
  const win = doc.defaultView;
  if (!win || doc.URL === "about:blank") return false;
  const enabled = (el: HTMLElement) => !el.matches(":disabled, [disabled]") && !el.closest('[aria-disabled="true"], [inert]');
  if (op === "back") win.history.back();
  else if (op === "reload") win.location.reload();
  else if (op === "approve") {
    const button = Array.from(doc.querySelectorAll<HTMLElement>('button, a, [role="button"]')).find((el) =>
      enabled(el) && [el.textContent, el.getAttribute("aria-label")].some((v) => normalize(v).startsWith("approve")));
    if (!button) return false;
    button.click();
  } else if (op === "prompt") {
    const ta = Array.from(doc.querySelectorAll("textarea")).find((el) =>
      el.getClientRects().length && win.getComputedStyle(el).visibility === "visible");
    if (!ta || !enabled(ta) || ta.readOnly) return false;
    if (ta.value !== text) {
      Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, "value")?.set?.call(ta, text);
      ta.dispatchEvent(new win.Event("input", { bubbles: true }));
      return false; // Let the controlled composer render its enabled Send button.
    }
    const send = ta.form?.querySelector<HTMLButtonElement>('button[type="submit"][aria-label="Send"]');
    if (send) {
      if (!enabled(send)) return false;
      send.click();
    } else {
      ta.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    }
  }
  return true;
}

function LiveBrowser({ stage: { url, op, opAt, text }, code }: { stage: Stage; code: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const lastOp = useRef(0);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (PREVIEW) return;
    setStatus("");
    if (!op || !opAt || lastOp.current === opAt) return;
    // A scene toggle or preview resize remounts this frame. Don't resend or approve twice.
    const key = `court:last-op:${code}`;
    try {
      if (sessionStorage.getItem(key) === String(opAt)) return;
    } catch { /* Storage may be unavailable. */ }
    setStatus(`waiting for ${op === "prompt" ? "Send" : op}…`);
    const deadline = Date.now() + 20000;
    const timer = window.setInterval(() => {
      const doc = frame.current?.contentDocument;
      const expired = Date.now() >= deadline;
      if (!expired && (!doc || !runOp(doc, op, text))) return;
      window.clearInterval(timer);
      lastOp.current = opAt;
      try {
        sessionStorage.setItem(key, String(opAt));
      } catch { /* The ref still covers this mount. */ }
      setStatus(expired ? "not found — try again" : "");
    }, 200);
    return () => window.clearInterval(timer);
  }, [opAt, op, text, url, code]);

  return <>
    <iframe className="court-live" key={url} ref={frame} src={url || "/"} title="Kaoly, live" />
    {!PREVIEW && <div className="court-status" role="status">
      <strong>LIVE · {url || "/"}</strong>{status && <span> · {status}</span>}
    </div>}
  </>;
}

function LiveDemo({ stage: { demo, step, at, mode } }: { stage: Stage }) {
  const flow = CASES.find((c) => c.n === demo);
  const action = flow?.steps[step];
  const frame = useRef<HTMLIFrameElement>(null);
  const last = useRef("");
  const finished = useRef("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const iframe = frame.current;
    const command = `${step}:${at}`;
    if (!iframe || !flow || !action || mode !== "live" || finished.current === command) return;
    if (PREVIEW) return;
    // A repeat of step zero reuses the frame, which may now be on a job page.
    const restart = step === 0 && last.current && last.current !== command;
    const previous = restart ? iframe.contentDocument : null;
    const route = action.route;
    let fallback: number | undefined;
    if (route) {
      try {
        const w = iframe.contentDocument?.defaultView;
        if (w && w.location.href !== "about:blank") {
          w.history.pushState(null, "", route);
          w.dispatchEvent(new w.PopStateEvent("popstate"));
        }
      } catch { /* The pathname check below handles failed navigation. */ }
      fallback = window.setTimeout(() => {
        if (!iframe.contentDocument?.location.pathname.startsWith(route)) iframe.src = route;
      }, 1500);
    } else if (restart) {
      iframe.src = flow.page;
    }
    last.current = command;
    const target = normalize(action.click ?? "");
    setStatus(target ? `waiting for: “${action.click}”…` : "");
    if (!target) {
      finished.current = command;
      return () => window.clearTimeout(fallback);
    }

    const deadline = Date.now() + 20000;
    const timer = window.setInterval(() => {
      if (Date.now() >= deadline) {
        window.clearInterval(timer);
        finished.current = command;
        setStatus("not found — press AGAIN");
        return;
      }
      const doc = iframe.contentDocument;
      if (!doc || doc === previous || doc.readyState !== "complete") return;
      if (route && !doc.location.pathname.startsWith(route)) return;
      for (const el of doc.querySelectorAll<HTMLElement>('button, a, [role="button"]')) {
        if (el.matches(":disabled, [disabled]") || el.closest('[aria-disabled="true"], [inert]')) continue;
        if (!normalize(el.textContent).includes(target) && !normalize(el.getAttribute("aria-label")).includes(target)) continue;
        window.clearInterval(timer);
        window.clearTimeout(fallback);
        finished.current = command;
        setStatus("");
        el.click();
        return;
      }
    }, 120);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(fallback);
    };
  }, [step, at, mode, flow, action]);

  if (!flow || !action) return null;
  return (
    <>
      <iframe key={demo} ref={frame} hidden={mode !== "live"} className="court-live" src={flow.page} title="Kaoly, live" />
      {!PREVIEW && mode === "live" && <div className="court-status" role="status">
        <strong>CASE {demo} · {flow.name.toUpperCase()}</strong> — step {step + 1} of {flow.steps.length} · {action.label}
        {status && <span> · {status}</span>}
      </div>}
    </>
  );
}

// --- Time-lapse: real events from the event store, replayed in order. ---

type FeedEvent = { id: string; ts: string; actor: string; kind: string; label?: string };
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

async function load<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

type Fact = { display: string; value: number; sample_size: number };
type Parts = { awaiting_count: number; in_branch_stock_count: number };
type Bookings = { groups: number; jobs: number };
const money = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });

const Evidence = memo(function Evidence() {
  const [facts, setFacts] = useState<Record<string, Fact | null>>({});
  const [parts, setParts] = useState<Parts | null>(null);
  const [bookings, setBookings] = useState<Bookings | null>(null);
  useEffect(() => {
    void load<{ values: typeof facts }>("/api/court/steps").then((d) => setFacts(d?.values ?? {}));
    void load<Parts>("/api/parts").then(setParts);
    void load<{ double_bookings: Bookings }>("/api/dispatch").then((d) => setBookings(d?.double_bookings ?? null));
  }, []);
  const { six_days: median, within_2_days: fast, a_envoyer_34: drafts, unbilled_63k: visits, overdue_1_94m: overdue } = facts;
  return (
    <section>
      <h2>What the data said</h2>
      <dl className="court-facts">
        <dt>{median?.display ?? "—"}</dt>
        <dd>Median request to send{median && ` · ${median.sample_size.toLocaleString("en-US")} sent quotes`}
          {fast && <small>Sent within 2 days: {fast.display}</small>}</dd>
        <dt>{drafts?.sample_size ?? "—"}</dt>
        <dd>Quotes drafted, never sent{drafts && <small>{money.format(drafts.value / 100)} HT face value</small>}</dd>
        <dt>{visits?.sample_size ?? "—"}</dt>
        <dd>Finished visits never invoiced{visits && <small>{money.format(visits.value / 100)} HT to check</small>}</dd>
        <dt>{overdue ? `€${(overdue.value / 100000000).toFixed(2)}M` : "—"}</dt>
        <dd>Overdue{overdue && ` on ${overdue.sample_size.toLocaleString("en-US")} invoices`} </dd>
        <dt>{parts?.awaiting_count ?? "—"}</dt>
        <dd>Jobs waiting for a part{parts && <small>{parts.in_branch_stock_count} with the part in branch stock</small>}</dd>
        <dt>{bookings?.groups ?? "—"}</dt>
        <dd>Double bookings{bookings && ` · ${bookings.jobs} jobs`}</dd>
      </dl>
    </section>
  );
});

function TimeLapse() {
  const [data, setData] = useState<{ events: FeedEvent[]; ledger: LedgerRow[]; feedOK: boolean; ledgerOK: boolean } | null>(null);
  const [p, setP] = useState(0); // 0..1 progress
  const [gone, setGone] = useState(false);

  useEffect(() => {
    void Promise.all([
      load<{ events: FeedEvent[] }>("/api/feed?limit=500"),
      load<{ ledger: LedgerRow[] }>("/api/court/lapse"),
    ]).then(([f, l]) => setData({
      events: (f?.events ?? []).sort((a, b) => a.ts.localeCompare(b.ts)), ledger: l?.ledger ?? [],
      feedOK: !!f?.events, ledgerOK: !!l?.ledger,
    }));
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
      <div className="court-lapse-grid">
        <Evidence />
        <section>
          <h2>What the team did today</h2>
          <div className="court-lapse-counter">
            <div><strong>{data.ledgerOK ? eur(sum("pipeline")) : "—"}</strong> Quotes approved</div>
            <div><strong>{data.ledgerOK ? eur(sum("billable_candidate")) : "—"}</strong> Missed invoices found</div>
          </div>
          <p className="court-lapse-note">Approved quotes and invoice drafts, not cash collected.</p>
          <div className="court-lapse-hires">
            {hires.map((h) => (
              <span key={h.id} className="court-hire-chip">
                {h.label?.split(" · ")[0] || `${NAME[h.actor] ?? "New team member"} joined`}
              </span>
            ))}
          </div>
          {compressed && p >= SPLIT && data.events.length > 0 && <p className="court-lapse-note">Today's events, replayed fast</p>}
          <ol className="court-lapse-feed">
            {passed.slice(-5).reverse().map((e) => (
              <li key={e.id}>
                <time>{compressed ? clock(Date.parse(e.ts)) : day(Date.parse(e.ts))}</time>
                {e.label || `${NAME[e.actor] ?? "The team"} ${DID[e.kind] ?? "did some work"}`}
              </li>
            ))}
          </ol>
          {!data.events.length && <p className="court-lapse-note">{data.feedOK ? "No events yet." : "Feed unavailable."}</p>}
        </section>
      </div>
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
