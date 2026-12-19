import { useEffect, useRef, useState } from "react";
import { AgentFace } from "./agent-face";
import { feedSentence } from "./backend/feed-words";
import { type FaceKey, faceKeyOf, setTalking, track } from "./agent-mood";
import { hireParts, partsHire } from "./backend/live-team";
import { bottleneckCards, isBottleneckAsk, routeRequest } from "./backend/live-threads";
import { plainText } from "./backend/plain";
import { streamEmployee, tidyAnswer } from "./data/answer-stream";
import { appSlugOf, type BrainAnswer } from "./data/wiki";
import { openEmployee, pageFace } from "./employee-link";
import { TIcon } from "./glyphs";
import { Prose } from "./markdown";
import { go, type Route } from "./router";
import { Section } from "./shell";
import { Button } from "./ui";
import { useReveal } from "./use-reveal";
import { openRoute } from "./wiki-frame";
import "./chip-set.css";
import "./team-page.css";
import "./wiki.css";
import "./employee-page.css";

// One AI employee's page (/team/employee/<id>): face, name and job; why we hired them, each reason linked to its
// evidence page; their recent work from the feed; and an Ask box that answers from their own slice of the data.

interface Who {
  face: FaceKey;
  name: string;
  role: string;
  does: string;
  placeholder: string;
}

const WHO: Partial<Record<FaceKey, Who>> = {
  tom: {
    face: "tom",
    name: "Tom",
    role: "Repair quotes",
    does: "Reads quote requests, asks for what is missing, and prepares each quote for a person to approve.",
    placeholder: "Ask Tom about what you see",
  },
  billing: {
    face: "billing",
    name: "Billing chaser",
    role: "Invoices and late payments",
    does: "Finds finished work with no invoice and invoices paid late, then drafts the invoice or reminder for approval.",
    placeholder: "Ask Billing chaser about what you see",
  },
  dispatch: {
    face: "dispatch",
    name: "Dispatch",
    role: "Technician schedule",
    does: "Puts accepted jobs into a technician's calendar and flags anyone booked twice at once.",
    placeholder: "Ask Dispatch about what you see",
  },
  parts: {
    face: "parts",
    name: "Parts coordinator",
    role: "Spare parts",
    does: "Finds planned jobs stuck waiting for a part and checks whether that part is already on a shelf.",
    placeholder: "Ask Parts coordinator about what you see",
  },
  warranty: {
    face: "warranty",
    name: "Warranty claims assistant",
    role: "Warranty claims",
    does: "Finds parts fitted under manufacturer warranty with no claim, and drafts the claim for the buyer to check. It sends nothing.",
    placeholder: "Ask Warranty claims assistant about what you see",
  },
  renewals: {
    face: "renewals",
    name: "Renewals assistant",
    role: "Contract renewals",
    does: "Tracks maintenance contracts that end unless the customer says yes, and drafts the renewal letter.",
    placeholder: "Ask Renewals assistant about what you see",
  },
};

type Bottleneck = { key: string; role: string; employee_id: string; number: string; line: string; hired: boolean; doc_id: string | null };

interface Reason {
  text: string;
  page: string;
  /** The evidence link's words; each row names its own page. */
  link: string;
}

const eur = (n: number) => `€${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

/** The reasons we hired them, from the live API where it has the number, else the checked figures from the raw data. */
async function reasonsFor(face: FaceKey): Promise<Reason[]> {
  if (face === "tom") {
    return [
      { text: "6 days: the median wait from request to sent quote.", page: "topic-quote-delays", link: "Quote speed" },
      { text: "17.3% of sent quotes went out within 2 days (834 of 4,830).", page: "contradiction-quote-turnaround", link: "Claim vs data" },
      { text: "€527,644.71 face value sits in 34 drafts never sent, excluding VAT.", page: "topic-quotes", link: "Quote pipeline" },
    ];
  }
  if (face === "billing") {
    const [b, u] = await Promise.all([
      getJson<{ totals: { overdue_ttc_cents: number }; counts: { overdue: number } }>("/api/billing/candidates?limit=1"),
      // The unbilled amount shows only while the evidence check reproduces it exactly.
      getJson<{ value: number; details: { candidates: number; difference_cents: number } }>("/api/evidence/unbilled_63k").catch(() => null),
    ]);
    const m = (b.totals.overdue_ttc_cents / 1e8).toFixed(2);
    const unbilled =
      u && u.details.difference_cents === 0
        ? { text: `${u.details.candidates} finished visits never invoiced · €${Math.round(u.value / 100).toLocaleString("en-US")} excl. VAT.`, page: "topic-unbilled-work", link: "Unbilled visits" }
        : { text: "Some finished visits never get an invoice. Each is checked against its contract before billing.", page: "topic-unbilled-work", link: "Unbilled visits" };
    return [
      unbilled,
      { text: `€${m}M overdue on ${b.counts.overdue.toLocaleString("en-US")} invoices that are already billed.`, page: "topic-overdue", link: "Overdue invoices" },
    ];
  }
  if (face === "dispatch") {
    const d = await getJson<{ double_bookings: { groups: number; jobs: number }; handoffs: unknown[] }>("/api/dispatch");
    return [
      { text: `${d.double_bookings.groups} double bookings in the 1 to 5 December plan, touching ${d.double_bookings.jobs} jobs.`, page: "topic-double-bookings", link: "Double bookings" },
      { text: "190 jobs planned that week; 131 have a fixed slot.", page: "topic-planning", link: "Week plan" },
      ...(d.handoffs.length
        ? [{ text: `${d.handoffs.length} accepted job${d.handoffs.length === 1 ? "" : "s"} handed over on this visit.`, page: "topic-planning", link: "Handoffs" }]
        : []),
    ];
  }
  if (face === "warranty" || face === "renewals") {
    const r = await getJson<{ bottlenecks: Bottleneck[] }>("/api/askhire");
    const b = r.bottlenecks.find((x) => x.key === face);
    if (!b) return [];
    const page = face === "warranty" ? "topic-warranties" : "topic-contracts";
    return [{ text: `${b.number}. ${b.line}`, page, link: face === "warranty" ? "Warranty claims" : "Contracts" }];
  }
  const p = await getJson<{ awaiting_count: number; in_branch_stock_count: number }>("/api/parts");
  return [
    { text: `${p.awaiting_count} planned jobs are blocked, waiting for a part.`, page: "topic-blocked-jobs", link: "Blocked jobs" },
    { text: `${p.in_branch_stock_count} of those have the part in the building already.`, page: "topic-stock", link: "Warehouse stock" },
  ];
}

interface FeedEvent {
  id: string;
  ts: string;
  actor: string;
  to?: string[];
  label: string;
}

function useAsync<T>(make: () => Promise<T>, key: string): T | null | undefined {
  const [state, setState] = useState<{ key: string; value: T | null | undefined }>({ key, value: undefined });
  useEffect(() => {
    let live = true;
    make().then(
      (value) => live && setState({ key, value }),
      () => live && setState({ key, value: null }),
    );
    return () => {
      live = false;
    };
    // biome-ignore lint/correctness/useExhaustiveDependencies: the key names what `make` asks for
  }, [key]);
  return state.key === key ? state.value : undefined;
}

export function EmployeePage({ id }: { id: string }) {
  const face = faceKeyOf(id);
  const who = face ? WHO[face] : undefined;
  if (!who) {
    return (
      <Section title="Team" bare>
        <div className="team-page emp-page">
          <p className="empty">This role has no page yet. Its card is on the org chart.</p>
          <Button kind="secondary" className="team-small emp-back" onClick={() => go({ name: "team", tab: "org" })}>
            Open the org chart
          </Button>
        </div>
      </Section>
    );
  }
  return <EmployeeBody key={who.face} who={who} id={id} />;
}

function EmployeeBody({ who, id }: { who: Who; id: string }) {
  const [hireTick, setHireTick] = useState(0);
  const reasons = useAsync(() => reasonsFor(who.face), `${who.face}-${hireTick}`);
  const feed = useAsync(() => getJson<{ events: FeedEvent[] }>("/api/feed?limit=200"), `feed-${hireTick}`);
  const hire = useAsync(() => (who.face === "parts" ? partsHire() : Promise.resolve(null)), `hire-${hireTick}`);
  const docs = useAsync(() => getJson<{ bottlenecks: Bottleneck[] }>("/api/askhire"), `docs-${hireTick}`);
  const myDoc = docs?.bottlenecks.find((b) => b.employee_id === id && b.doc_id);
  // Newest first; a line that repeats the one above it is shown once.
  const mine = (feed?.events ?? [])
    .filter((e) => e.actor === id || e.to?.includes(id))
    .map((e) => ({ ...e, label: noCodes(feedSentence(e.label, actorLabel(e.actor, id, who.name))) }))
    .filter((e, i, all) => i === 0 || all[i - 1]?.label !== e.label)
    .slice(0, 10);
  const [hiring, setHiring] = useState<"idle" | "busy" | string>("idle");

  return (
    <Section title="Team" bare>
      <div className="team-page emp-page">
        <Button kind="text" className="team-small team-plain emp-back" onClick={() => go({ name: "team", tab: "org" })}>
          ← Team
        </Button>
        <header className="emp-head">
          <span className="emp-face">
            <AgentFace
              face={who.face}
              size={112}
              label={who.name}
              fallback={<img src={`/faces/${who.face}.png`} alt="" width={112} height={112} />}
            />
          </span>
          <div className="emp-head-text">
            <h1 className="team-page-title emp-name">{who.name}</h1>
            <p className="emp-role">{who.role}</p>
            <p className="emp-does">{who.does}</p>
            {who.face === "parts" && hire !== undefined && (
              <div className="emp-hire">
                {hire?.hired ? (
                  <span className="emp-badge">Hired today</span>
                ) : (
                  <>
                    <span className="emp-badge emp-badge-next">The next hire</span>
                    <Button
                      kind="primary"
                      className="team-small"
                      disabled={hiring === "busy"}
                      onClick={async () => {
                        setHiring("busy");
                        try {
                          await hireParts();
                          setHiring("idle");
                          setHireTick((n) => n + 1);
                        } catch (err) {
                          setHiring(err instanceof Error ? err.message : "The hire did not go through.");
                        }
                      }}
                    >
                      {hiring === "busy" ? "Hiring…" : "Hire"}
                    </Button>
                  </>
                )}
              </div>
            )}
            {hiring !== "idle" && hiring !== "busy" && (
              <p className="problem" role="alert">
                {hiring}
              </p>
            )}
          </div>
        </header>

        {myDoc?.doc_id && (
          <section aria-labelledby="emp-doc-h" className="emp-section">
            <h2 id="emp-doc-h" className="team-section-title">
              First document
            </h2>
            <button type="button" className="wiki-chat-link" onClick={() => go({ name: "work-doc", id: myDoc.doc_id as string })}>
              Open the plan to review →
            </button>
          </section>
        )}

        <section aria-labelledby="emp-why-h" className="emp-section">
          <h2 id="emp-why-h" className="team-section-title">
            Why we hired them
          </h2>
          {reasons === undefined && <p className="team-empty">Loading…</p>}
          {reasons === null && <p className="team-empty">The numbers did not load. Reload the page.</p>}
          {reasons && (
            <ul className="emp-why">
              {reasons.map((r) => (
                <li key={r.text}>
                  <span>{r.text}</span>
                  <button type="button" className="wiki-chat-link" onClick={() => go(openRoute(appSlugOf(r.page)))}>
                    {r.link} →
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="emp-ask-h" className="emp-section">
          <h2 id="emp-ask-h" className="team-section-title">
            Ask {who.name}
          </h2>
          <AskBox who={who} id={id} />
        </section>

        <section aria-labelledby="emp-feed-h" className="emp-section">
          <h2 id="emp-feed-h" className="team-section-title">
            Latest work
          </h2>
          {feed === undefined && <p className="team-empty">Loading…</p>}
          {feed === null && <p className="team-empty">The latest work did not load.</p>}
          {feed && mine.length === 0 && <p className="team-empty">Nothing yet. New work shows up here as it happens.</p>}
          <ul className="team-lately">
            {mine.map((e) => (
              <li key={e.id}>
                <span className="team-lately-text">{e.label}</span>
                <time className="row-detail" dateTime={e.ts}>
                  {when(e.ts)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Section>
  );
}

const EMP_NAMES: Record<string, string> = {
  emp_tom_01: "Tom",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
  emp_parts_01: "Parts coordinator",
};
/** Who did a feed line: "You" for the visitor, the employee's name, or "A technician". */
function actorLabel(actor: string, self: string, selfName: string): string {
  if (actor === self) return selfName;
  if (actor === "visitor" || actor === "operator") return "You";
  return EMP_NAMES[actor] ?? (actor.startsWith("human:") ? "A technician" : actor);
}

/** A feed line without row codes: job and part codes and date ranges go, the words stay. */
function noCodes(text: string): string {
  return text
    .replace(/\s*\(\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}\)/g, "")
    .replace(/\s*\((?:[A-Z0-9]+-)+[A-Z0-9]+\)/g, "")
    .replace(/\bPLAN-\d{4}-\d+\b/g, "a job")
    .replace(/^Reply from ([^(:]+?)\s*\(technician\):\s*(?:[A-Z0-9]+-)+[A-Z0-9]+\.?$/, "$1 confirmed the part")
    .replace(/\b(\d+) x (?:[A-Z0-9]+-)+[A-Z0-9]+ at\b/g, "$1 in stock at")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** "14:05" today, "Dec 18" before. */
function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Citations from the employee's own data open the evidence page for that data; wiki pages open themselves. */
const DATA_PAGE: Record<string, string | null> = {
  "data-tom-quotes": "topic-quote-delays",
  "data-billing-overdue": "topic-overdue",
  "data-dispatch-plan": "topic-double-bookings",
  "data-parts-blocked": "topic-blocked-jobs",
  "feed-recent-work": null,
  "case-your-request": null,
};

function sourceRoute(slug: string): Route | null {
  if (slug in DATA_PAGE) {
    const page = DATA_PAGE[slug];
    return page ? openRoute(appSlugOf(page)) : slug === "case-your-request" ? { name: "home" } : null;
  }
  return openRoute(appSlugOf(slug));
}

/** The colleague an answer points to ("That's Billing chaser's job"), if any. */
function colleagueIn(text: string, self: FaceKey): FaceKey | null {
  const m = /That's (?:the )?(.+?)'s job/i.exec(text);
  const face = pageFace(m?.[1]);
  return face && face !== self ? face : null;
}

type Sent = { text: string; live: string; answer: BrainAnswer | null | undefined; act?: Act | null };

/** What the team did for a request (POST /api/speech/turn, the same intake as the home composer). */
interface Act {
  reply: string;
  action: string;
  case_id: string | null;
  employee_name: string;
  card: { title: string; rows: { label: string; amount?: string; date?: string; target?: string; id?: string }[]; note?: string; action?: { label: string; target: string; id?: string } } | null;
}

// On each page, the words that ask the employee to do their job rather than answer a question.
// Billing chaser, Dispatch and Parts coordinator answer every question in their niche from the data
// (POST /api/employee/<id>/ask); only hiring runs a turn.
const ACT_RE: Partial<Record<FaceKey, RegExp>> = {
  parts: /\bhire\b/i,
};
const YES = /^\s*(yes|yeah|yep|sure|ok|okay|confirm|go ahead|do it|oui)\b/i;

/** The employee who acts on `text` from this page, or null for a question to answer from the data. A repair request
 * starts Tom's quote from any page (the shared router's rule); each page's own job words run that employee. */
function actorFor(face: FaceKey, text: string, lastAction: string | undefined): FaceKey | null {
  if (lastAction === "hire_confirm" && YES.test(text)) return "parts";
  if (routeRequest(text) === "tom") return "tom";
  return ACT_RE[face]?.test(text) ? face : null;
}

async function actTurn(text: string, route: FaceKey): Promise<Act> {
  const form = new FormData();
  form.append("text", text);
  form.append("speak", "0");
  form.append("route", route);
  const res = await fetch("/api/speech/turn", { method: "POST", credentials: "include", body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error ?? `/api/speech/turn: ${res.status}`);
  return json as Act;
}

/** Where a card's button goes. */
function cardRoute(target: string, id: string | undefined | null): Route {
  if (target === "quote" && id) return { name: "job", id };
  if (target === "billing") return { name: "billing-check" };
  if (target === "dispatch") return { name: "team-employee", id: "emp_dispatch_01" };
  if (target === "parts") return { name: "team-employee", id: "emp_parts_01" };
  if (target === "wiki") return { name: "wiki" };
  return { name: "home" };
}

function AskBox({ who, id }: { who: Who; id: string }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState<Sent[]>([]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  // A suggested-question chip in an answer asks it here.
  const sendRef = useRef<(words: string) => void>(() => {});
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ text: string }>).detail;
      e.preventDefault();
      sendRef.current(d.text);
    };
    window.addEventListener("brevane-ask", on);
    return () => window.removeEventListener("brevane-ask", on);
  }, []);

  sendRef.current = (w: string) => void send(w);
  async function send(asked?: string) {
    const words = (asked ?? text).trim();
    if (!words || busy) return;
    setBusy(true);
    setText("");
    setSent((list) => [...list, { text: words, live: "", answer: undefined }]);
    const update = (change: Partial<Sent>) => setSent((list) => list.map((m, i) => (i === list.length - 1 ? { ...m, ...change } : m)));
    if (isBottleneckAsk(words)) {
      // "What's slowing us down?": the choke points from the records, each with a hire button.
      const cards = await getJson<{ bottlenecks: Bottleneck[] }>("/api/askhire").catch(() => null);
      update({ answer: cards ? { answer: bottleneckCards(cards.bottlenecks), citations: [] } : null });
      setBusy(false);
      return;
    }
    const actor = actorFor(who.face, words, sent[sent.length - 1]?.act?.action);
    if (actor) {
      const act = await track(actor, actTurn(words, actor)).catch(() => null);
      update({ act, answer: act ? { answer: act.reply, citations: [] } : null });
      setBusy(false);
      requestAnimationFrame(() => end.current?.scrollIntoView({ block: "nearest" }));
      return;
    }
    let first: () => void = () => {};
    void track(who.face, new Promise<void>((done) => { first = done; }));
    const answer = await streamEmployee(id, words, (live) => {
      first();
      setTalking(who.face, true);
      update({ live });
    }).catch(() => null);
    first();
    setTalking(who.face, false);
    update({ answer });
    setBusy(false);
    requestAnimationFrame(() => end.current?.scrollIntoView({ block: "nearest" }));
  }

  return (
    <div className="emp-ask">
      {sent.length > 0 && (
        <div className="emp-ask-list">
          {sent.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: sends are append-only, position is the identity
            <div key={i} className="wiki-chat-sent">
              <p className="wiki-chat-bubble">{m.text}</p>
              {m.act ? <ActAnswer act={m.act} fallback={who} /> : <EmployeeAnswer who={who} live={m.live} answer={m.answer} />}
            </div>
          ))}
          <div ref={end} />
        </div>
      )}
      <form
        className="wiki-chat-composer emp-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          rows={2}
          value={text}
          maxLength={500}
          placeholder={who.placeholder}
          aria-label={who.placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <div className="wiki-chat-tools">
          <button type="submit" className="wiki-chat-send" aria-label="Send" disabled={busy || !text.trim()}>
            <TIcon name="send" size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}

function EmployeeAnswer({ who, live, answer }: { who: Who; live: string; answer: BrainAnswer | null | undefined }) {
  const done = answer !== undefined;
  const { text, sources } = answer ? tidyAnswer(answer.answer, answer.citations) : tidyAnswer(live);
  const shown = useReveal(text, !done);
  const thinking = !done && !live;
  const colleague = done ? colleagueIn(text, who.face) : null;
  return (
    <div className="bubble-row agent-row wiki-chat-answer">
      <span className="agent-mark">
        <AgentFace face={who.face} size={32} label={who.name} fallback={<img src={`/faces/${who.face}.png`} alt="" width={32} height={32} />} />
      </span>
      <div className="bubble-stack">
        {answer === null ? (
          <p className="wiki-chat-fail">{who.name} did not answer. Try again.</p>
        ) : thinking ? (
          <p className="shimmer-text" role="status">
            Thinking…
          </p>
        ) : (
          <div className={`wiki-prose${done ? "" : " wiki-stream"}`}>
            <Prose
              text={shown}
              wiki={{
                titles: new Map(),
                sources: sources.map((s) => ({ label: s.title, ref: s.slug, kind: "file", subject: s.title, sender: "" })),
                onOpen: (slug) => {
                  const r = sourceRoute(slug);
                  if (r) go(r);
                },
              }}
            />
          </div>
        )}
        {done && sources.length > 0 && (
          <div className="chip-set emp-cites" aria-label="Sources">
            {sources.map((s) => {
              const r = sourceRoute(s.slug);
              return r ? (
                <button key={s.slug} type="button" className="chip-toggle" onClick={() => go(r)}>
                  {s.n}. {s.title}
                </button>
              ) : (
                <span key={s.slug} className="chip-toggle emp-cite-static">
                  {s.n}. {s.title}
                </span>
              );
            })}
          </div>
        )}
        {colleague && (
          <button type="button" className="wiki-chat-link" onClick={() => openEmployee(colleague)}>
            Ask {WHO[colleague]?.name} →
          </button>
        )}
      </div>
    </div>
  );
}


/** The team's reply to a request: who did it, what they did in one or two sentences, the card and its button. */
function ActAnswer({ act, fallback }: { act: Act; fallback: Who }) {
  const actor = WHO[pageFace(act.employee_name) ?? fallback.face] ?? fallback;
  const card = act.card;
  // A new repair case gets Tom's own short line; every other reply is the team's text as written.
  const amount = card?.title.match(/€[\d,.]+/)?.[0];
  const reply =
    act.case_id && act.action === "opened" && amount
      ? `On it. I've opened a repair case and drafted a quote: ${amount}. It's waiting for your OK.`
      : act.case_id && amount
        ? `Your repair case is open. The quote is ${amount} and waits for your OK.`
        : act.reply;
  const open: { label: string; route: Route } | null = act.case_id
    ? { label: "Open the case", route: { name: "job", id: act.case_id } }
    : card?.action
      ? { label: card.action.label, route: cardRoute(card.action.target, card.action.id) }
      : null;
  return (
    <div className="bubble-row agent-row wiki-chat-answer">
      <span className="agent-mark">
        <AgentFace face={actor.face} size={32} label={actor.name} fallback={<img src={`/faces/${actor.face}.png`} alt="" width={28} height={28} />} />
      </span>
      <div className="bubble-stack">
        <div className="wiki-prose">
          <Prose text={plainText(reply)} />
        </div>
        {card && (
          <div className="emp-act-card">
            <p className="emp-act-title">{card.title}</p>
            {card.rows.length > 0 && (
              <ul className="emp-act-rows">
                {card.rows.slice(0, 5).map((r, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: rows come as one fixed list
                  <li key={i}>
                    <span>{noCodes(plainText(r.label)).replace(/\bTechnician E\d+\b/g, "A technician")}</span>
                    <span className="row-detail">{[r.amount, r.date].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {open && (
          <Button kind="secondary" className="team-small emp-act-open" onClick={() => go(open.route)}>
            {open.label}
          </Button>
        )}
      </div>
    </div>
  );
}
