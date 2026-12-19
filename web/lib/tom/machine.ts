// Tom's repair quote state machine.
// One pipeline for both intakes (bakery button and inbound email):
//   new -> triaging -> blocked_chasing -> ready_for_review -> approved -> sent -> accepted (-> booked by Dispatch)
//                                                          \-> rejected
// Every real step emits a FeedEvent. No timers: events only come from real calls.
// Three clocks stay distinct: requested_at, ready_at, sent_at (actual send only). A sandbox send sets
// sent_simulated=true and meta.sent_simulated_at, never sent_at.
import type {
  ApprovalItem, Branch, Case, FeedEvent, Handoff, LedgerEvent, Mode, Quote, QuoteLine, SourceRef, Store,
} from "../contract";
import { K as SK } from "../store/keys";
import { addApproval, recordLedger } from "../store/events";
import { emit, feedKeys, DISPATCH, TOM } from "./feed";
import { detectBranch, detectMachineType, type TomData } from "./evidence";
import { MACHINE_EN, QUESTION, SYMPTOM_EN, basisFor, machineLabel, pickTechnician, replacementFor, understandRules, type Basis, type Symptom, type Understanding } from "./understand";
import type { ExtractedIntent, Llm } from "./llm";
import { ruleLlm } from "./llm";
import { voiceStyle } from "../voice/profile";
import { renderQuotePdf } from "./quotePdf";

// ---------- types ----------

export interface NormalizedEmail {
  from: string;
  subject: string;
  text: string;
  message_id: string;
  in_reply_to?: string;
  references?: string[];
  case_code?: string;
  /** Set by the inbound adapter from Auto-Submitted / Precedence / List-Id headers. */
  auto_submitted?: boolean;
}

export interface OutboundEmail {
  to: string; // always the case's verified original sender; never chosen by a user or the model
  subject: string;
  text: string;
  message_id: string;
  in_reply_to?: string;
  references: string[];
  attachments: { filename: string; content: Uint8Array; content_type: string }[];
  idempotency_key: string;
  /** Tom case id, so a thread-aware adapter can find the email thread. */
  case_id?: string;
}
export interface EmailAdapter {
  send(msg: OutboundEmail): Promise<{ provider_message_id?: string }>;
}

export interface ThreadMessage {
  id: string;
  ts: string;
  from: string; // employee id, or "customer"
  to: string[];
  kind: "inbound" | "chase" | "reply" | "outbound" | "note";
  text: string;
  simulated: boolean;
  label?: string; // e.g. "Simulated reply"
}

export interface TomMeta {
  case_id: string;
  case_code: string;
  branch: Branch;
  machine_type: string | null;
  request_text: string;
  /** Private: only used as the reply recipient. Never shown in world-readable UI. */
  customer_email?: string;
  thread: ThreadMessage[];
  approval_id?: string;
  message_ids: string[]; // inbound and outbound Message-IDs on this thread, for In-Reply-To/References
  sent_simulated_at?: string;
  send_gen: number;
  last_send_error?: string;
  intake_mode: Mode;
  symptom?: Symptom | null;
  urgency?: "high" | "normal";
  replacement?: boolean;
  detail_given?: boolean;
  understood_via?: "model" | "rules";
  /** Plain English machine name for titles ("ice cream machine"). */
  machine_label?: string | null;
  /** How the request came in, for plain timeline words. */
  channel?: Channel;
}
export type Channel = "voice" | "chat" | "email" | "button";
const CHANNEL_WORDS: Record<Channel, string> = { voice: "by voice", chat: "in chat", email: "by email", button: "from the app" };

export interface TomDeps {
  store: Store;
  data: TomData;
  llm?: Llm;
  email?: EmailAdapter;
  now?: () => Date;
  /** Attach the prepared technician answer right after the chase (default true). */
  autoAnswer?: boolean;
  mailDomain?: string;
}

export interface CaseView {
  case: Case;
  quote: Quote;
  meta: Omit<TomMeta, "customer_email"> & { has_customer_email: boolean };
  approval: ApprovalItem | null;
  events: FeedEvent[];
  clocks: Clocks;
}

export interface Clocks {
  requested_at: string;
  ready_at: string | null;
  sent_at: string | null;
  sent_simulated_at: string | null;
  request_to_review_ready_ms: number | null;
  request_to_send_ms: number | null; // actual send only
  ready_to_send_ms: number | null; // actual send only
  request_to_sandbox_send_ms: number | null; // simulated send, labelled as such
}

export type Result = { ok: true; status: 200; already?: boolean; view: CaseView } | { ok: false; status: 404 | 409 | 422; error: string; view?: CaseView };

// ---------- keys ----------

export const keys = {
  case: (id: string) => `tom:case:${id}`,
  quote: (id: string) => `tom:quote:${id}`,
  meta: (caseId: string) => `tom:meta:${caseId}`,
  approval: (id: string) => SK.approval(id), // shared approval queue (foundation keys)
  sessionCase: (sid: string) => `tom:session_case:${sid}`,
  code: (code: string) => `tom:code:${code.toUpperCase()}`,
  msgid: (mid: string) => `tom:msgid:${mid.trim().toLowerCase()}`,
  inbound: (mid: string) => `tom:inbound:${mid.trim().toLowerCase()}`,
  decision: (qid: string) => `action:quote:${qid}:decision`,
  accept: (qid: string) => `action:quote:${qid}:accept`,
  send: (qid: string, gen: number | "sandbox") => `action:quote:${qid}:send:${gen}`,
  handoff: (id: string) => `handoff:${id}`,
  handoffs: (to: string) => `handoffs:${to}`,
  ledgerTotal: (cat: string) => SK.counter(cat), // global counter (foundation recordLedger)
  quoteSeq: "tom:quote_seq",
};

export const BAKERY_REQUEST =
  "Our bakery freezer died overnight. The door does not close and there is ice on the seal. Can you quote a repair?";

const FAMILY_EN: Record<string, string> = {
  JOINT: "door seal", SONDE: "temperature probe", FLUID: "refrigerant", CHARN: "door hinge", RESIS: "heating element",
  COMP: "compressor", VEVAP: "evaporator fan", VCOND: "condenser fan", REGUL: "controller", MOTEX: "extractor motor",
  POMPE: "pump", ELECV: "solenoid valve", DETEN: "expansion valve", THERM: "thermostat", CONDO: "capacitor",
  CONTA: "contactor", FILTR: "filter", GENVA: "steam generator", BRAS: "wash arm", SURCH: "overload relay",
};
const familyName = (f: string | null) => (f ? FAMILY_EN[f] ?? f : "part");

// ---------- helpers ----------

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return "TOM-" + Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`;
const eurosGrouped = (cents: number) => `€${(cents / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ms = (a?: string | null, b?: string | null) => (a && b ? Date.parse(b) - Date.parse(a) : null);

function ctx(deps: TomDeps) {
  return { store: deps.store, now: deps.now ?? (() => new Date()), llm: deps.llm ?? ruleLlm };
}

async function load(store: Store, caseId: string) {
  const c = await store.get<Case>(keys.case(caseId));
  if (!c || !c.quote_id) return null;
  const q = await store.get<Quote>(keys.quote(c.quote_id));
  const m = await store.get<TomMeta>(keys.meta(caseId));
  if (!q || !m) return null;
  return { c, q, m };
}

export async function getCaseView(store: Store, caseId: string): Promise<CaseView | null> {
  const l = await load(store, caseId);
  if (!l) return null;
  const { c, q, m } = l;
  const approval = m.approval_id ? await store.get<ApprovalItem>(keys.approval(m.approval_id)) : null;
  const events = await store.range<FeedEvent>(feedKeys.case(caseId), 0, -1);
  const { customer_email, ...rest } = m;
  return {
    case: c,
    quote: q,
    meta: { ...rest, has_customer_email: Boolean(customer_email) },
    approval,
    events,
    clocks: {
      requested_at: q.requested_at,
      ready_at: q.ready_at ?? null,
      sent_at: q.sent_at ?? null,
      sent_simulated_at: m.sent_simulated_at ?? null,
      request_to_review_ready_ms: ms(q.requested_at, q.ready_at),
      request_to_send_ms: ms(q.requested_at, q.sent_at),
      ready_to_send_ms: ms(q.ready_at, q.sent_at),
      request_to_sandbox_send_ms: ms(q.requested_at, m.sent_simulated_at),
    },
  };
}

async function viewOrThrow(store: Store, caseId: string): Promise<CaseView> {
  const v = await getCaseView(store, caseId);
  if (!v) throw new Error(`case ${caseId} vanished`);
  return v;
}

// ---------- intake ----------

/** Bakery button. One case per visitor session: a second click returns the same case. */
export async function intakeBakery(deps: TomDeps, sessionId: string, requestId?: string | null): Promise<Result> {
  const { store } = ctx(deps);
  const caseId = `case_${crypto.randomUUID()}`;
  // One send from the composer is one new case: the same request id (a retry) returns it, a new id opens another.
  if (requestId) {
    const key = `tom:request_case:${sessionId}:${requestId}`;
    const won = await store.setIfAbsent(key, caseId);
    const id = won ? caseId : ((await store.get<string>(key)) ?? caseId);
    if (!won) {
      const v = await getCaseView(store, id);
      if (v) return { ok: true, status: 200, already: true, view: v };
    }
    // Follow-up words without a case in hand go to the newest case.
    await store.set(keys.sessionCase(sessionId), id);
    return createCase(deps, { caseId: id, sessionId, origin: "bakery", text: BAKERY_REQUEST });
  }
  const won = await store.setIfAbsent(keys.sessionCase(sessionId), caseId);
  if (!won) {
    const existing = await store.get<string>(keys.sessionCase(sessionId));
    const v = existing ? await getCaseView(store, existing) : null;
    if (v) return { ok: true, status: 200, already: true, view: v };
    // A crashed earlier intake left the key without a case: continue with that id.
    return createCase(deps, { caseId: existing ?? caseId, sessionId, origin: "bakery", text: BAKERY_REQUEST });
  }
  return createCase(deps, { caseId, sessionId, origin: "bakery", text: BAKERY_REQUEST });
}

/** Any typed or spoken repair request. One case per request id (a resend with the same id returns the same case). */
export async function intakeRequest(
  deps: TomDeps, sessionId: string, text: string, o: { requestId?: string | null; origin?: Case["origin"]; channel?: Channel } = {},
): Promise<Result> {
  const { store } = ctx(deps);
  const clean = text.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 2000) || BAKERY_REQUEST;
  const rid = (o.requestId ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80) || crypto.randomUUID();
  const key = `tom:request_case:${sessionId}:${rid}`;
  const caseId = `case_${crypto.randomUUID()}`;
  const won = await store.setIfAbsent(key, caseId);
  const id = won ? caseId : ((await store.get<string>(key)) ?? caseId);
  if (!won) {
    const v = await getCaseView(store, id);
    if (v) return { ok: true, status: 200, already: true, view: v };
  }
  // The visitor's latest case answers "status?" and "I accept".
  await store.set(keys.sessionCase(sessionId), id);
  return createCase(deps, { caseId: id, sessionId, origin: o.origin ?? "bakery", text: clean, customerLabel: `Customer ${id.slice(5, 9).toUpperCase()}`, channel: o.channel ?? "chat" });
}

/** Words in, understanding out: the model fills a fixed schema when available; keyword rules always run and fill gaps. */
export async function understandRequest(deps: TomDeps, text: string): Promise<Understanding> {
  const rules = understandRules(text, detectBranch);
  const llm = deps.llm ?? ruleLlm;
  const m = llm.understand ? await llm.understand(text) : null;
  if (!m) return rules;
  return {
    machine_type: m.machine_type ?? rules.machine_type,
    symptom: m.symptom ?? rules.symptom,
    branch: rules.branch === "lyon" || m.branch === "lyon" ? "lyon" : "paris",
    urgency: m.urgency === "high" || rules.urgency === "high" ? "high" : "normal",
    replacement: m.replacement || rules.replacement,
    detail_given: rules.detail_given,
    via: "model",
  };
}

/** A real quote that was drafted and never sent, as Tom reviews it. The price is the original draft's; Tom never re-prices it. */
export interface WaitingCaseInput {
  quoteId: string; text: string; branch: Branch; machineHint: string | null; label: string;
  draft: {
    value_cents: number; work_label: string; drafted_on: string; age_days: number; sources: SourceRef[];
    checks: { label: string; ok: boolean; text: string }[];
  };
}

/** A judge picks a real quote that was drafted and never sent. One case per visitor per quote: a second click returns it. */
export async function intakeWaitingQuote(deps: TomDeps, sessionId: string, w: WaitingCaseInput): Promise<Result> {
  const { store } = ctx(deps);
  const caseId = `case_${crypto.randomUUID()}`;
  const key = `tom:waiting_case:${sessionId}:${w.quoteId}`;
  const won = await store.setIfAbsent(key, caseId);
  const id = won ? caseId : ((await store.get<string>(key)) ?? caseId);
  if (!won) {
    const v = await getCaseView(store, id);
    if (v) return { ok: true, status: 200, already: true, view: v };
  }
  const r = await createCase(deps, {
    caseId: id, sessionId, origin: "manual", text: w.text, branchHint: w.branch, machineHint: w.machineHint,
    customerLabel: w.label, receivedLabel: "Tom picked up a quote that was drafted and never sent", skipTriage: true,
  });
  if (!r.ok) return r;
  return refreshWaitingDraft(deps, id, w.draft);
}

/** Review the existing draft, note what is missing, keep the original price, write a cover note and queue it for approval. */
async function refreshWaitingDraft(deps: TomDeps, caseId: string, d: WaitingCaseInput["draft"]): Promise<Result> {
  const { store, now } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q, m } = l;
  const base = { actor: TOM, simulated: false, mode: m.intake_mode, correlation_id: c.id, session_id: c.session_id, ref: { case_id: c.id, quote_id: q.id } };
  q.state = "triaging";
  await store.set(keys.quote(q.id), q);
  await emit(store, {
    ...base, to: [], kind: "data_consulted",
    label: `Tom read the original draft: ${d.work_label}, ${eurosGrouped(d.value_cents)} excl. VAT, drafted ${d.drafted_on}`,
    sources: d.sources,
  }, now);
  for (const ch of d.checks) {
    await emit(store, { ...base, to: [], kind: ch.ok ? "data_consulted" : "missing_info", label: ch.ok ? ch.text : `Missing: ${ch.text.replace(/^No /, "no ")}`, sources: d.sources }, now);
  }
  m.thread.push({
    id: `msg_${crypto.randomUUID()}`, ts: now().toISOString(), from: TOM, to: [], kind: "note", simulated: false,
    text: [`Review of the draft from ${d.drafted_on}:`, ...d.checks.map((ch) => `- ${ch.ok ? "OK" : "Missing"}: ${ch.text}`)].join("\n"),
    label: "Review notes",
  });

  q.lines = [{ label: d.work_label, qty: 1, unit_cents: d.value_cents, source: d.sources[0], source_label: `Original draft, ${d.drafted_on}` }];
  q.value_cents = d.value_cents;
  q.state = "ready_for_review";
  q.ready_at = now().toISOString();
  q.pdf_url = `/api/cases/${c.id}/pdf`;
  await store.set(keys.quote(q.id), q);

  const cover = [
    `Hello, sorry for the wait. Here is our quote from ${d.drafted_on} (${d.work_label.toLowerCase()}).`,
    `Total: ${eurosGrouped(d.value_cents)} excl. VAT, as first drafted. Reply "I accept" to go ahead. This quote is not a commercial offer.`,
  ].join(" ");
  m.thread.push({ id: `draft_${q.id}`, ts: q.ready_at, from: TOM, to: ["customer"], kind: "outbound", text: cover, simulated: false, label: "Draft, awaiting review" });

  const approvalId = `appr_${q.id}`;
  const item: ApprovalItem = {
    id: approvalId, kind: "quote", title: `Send this ${d.age_days}-day-old quote: ${eurosGrouped(d.value_cents)}`,
    owner: TOM, amount_cents: d.value_cents, evidence: d.sources,
    on_approve: "The quote is marked approved and goes to Dispatch. No email is sent.",
    state: "pending", session_id: c.session_id, ref: { quote_id: q.id },
  };
  await addApproval(store, item);
  m.approval_id = approvalId;
  await store.set(keys.meta(c.id), m);
  await emit(store, {
    ...base, to: [], kind: "draft_ready", label: `Tom refreshed the draft at its original price: ${eurosGrouped(d.value_cents)} excl. VAT, ready for review`,
    ref: { ...base.ref, item_id: approvalId }, sources: d.sources,
  }, now);
  return { ok: true, status: 200, view: await viewOrThrow(store, caseId) };
}

const AUTO_SENDER = /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply|bounce)/i;

export type EmailOutcome =
  | { handled: "ignored"; reason: string }
  | { handled: "duplicate"; case_id: string | null }
  | { handled: "new_case" | "updated"; result: Result; intent?: ExtractedIntent };

export interface IntakeOpts {
  /** Case the email rail already bound this mail to (thread headers or subject code). */
  caseId?: string;
  /** The email rail authenticated the sender (SPF/DKIM/DMARC) and made it a thread participant. */
  participant?: boolean;
  /** Forwarded body. Untrusted data, used only to detect the machine and branch. */
  extraText?: string;
}

/** Inbound email. Same pipeline as the bakery button. The body is data: only the fixed intent schema drives actions. */
export async function intakeEmail(deps: TomDeps, email: NormalizedEmail, opts: IntakeOpts = {}): Promise<EmailOutcome> {
  const { store, llm, now } = ctx(deps);
  const from = email.from.trim().toLowerCase();
  if (email.auto_submitted || AUTO_SENDER.test(from)) return { handled: "ignored", reason: "auto_reply_or_bounce" };
  if (!email.message_id) return { handled: "ignored", reason: "no_message_id" };
  if (!(await store.setIfAbsent(keys.inbound(email.message_id), now().toISOString()))) {
    return { handled: "duplicate", case_id: await store.get<string>(keys.msgid(email.message_id)) };
  }

  // Resolve the case: explicit short code first, then thread headers.
  let caseId: string | null = opts.caseId ?? null;
  const code = caseId ? null : email.case_code ?? `${email.subject} ${email.text}`.match(/\bTOM-[A-Z2-9]{6}\b/i)?.[0];
  if (code) caseId = await store.get<string>(keys.code(code));
  for (const ref of [email.in_reply_to, ...(email.references ?? [])]) {
    if (caseId || !ref) continue;
    caseId = await store.get<string>(keys.msgid(ref));
  }
  const intent = await llm.extractIntent(email.subject, email.text);
  const text = email.text.slice(0, 4000);
  // Forwarded text is data: only machine and branch detection read it.
  const facts = opts.extraText ? `${text}\n${opts.extraText.slice(0, 4000)}` : text;
  if (!intent.machine_hint && opts.extraText) intent.machine_hint = detectMachineType(opts.extraText);

  if (!caseId) {
    const newId = `case_${crypto.randomUUID()}`;
    await store.set(keys.msgid(email.message_id), newId);
    const result = await createCase(deps, {
      caseId: newId,
      sessionId: `email:${newId}`,
      origin: "email",
      text,
      customerEmail: from,
      inboundMessageId: email.message_id,
      machineHint: intent.machine_hint,
      branchHint: intent.branch ?? (opts.extraText ? detectBranch(facts) : null),
    });
    return { handled: "new_case", result, intent };
  }

  await store.set(keys.msgid(email.message_id), caseId);
  const l = await load(store, caseId);
  if (!l) return { handled: "ignored", reason: "case_not_found" };
  const { c, q, m } = l;
  // Case-scoped authorization: the original sender, or a participant the email rail authenticated on this thread.
  const authorised = opts.participant === true || (Boolean(m.customer_email) && m.customer_email === from);
  m.message_ids.push(email.message_id);
  m.thread.push({ id: email.message_id, ts: now().toISOString(), from: "customer", to: [TOM], kind: "inbound", text, simulated: false });
  await store.set(keys.meta(caseId), m);
  await emit(store, {
    actor: TOM, to: [], kind: "request_received", label: `Tom received a reply on ${m.case_code} (intent: ${intent.intent})`,
    ref: { case_id: caseId, quote_id: q.id }, simulated: false, mode: "live_email", correlation_id: caseId, session_id: c.session_id,
  }, now);
  if (!authorised) {
    await note(deps, c, q, "Reply came from a different sender than the requester. Kept as a note; no action taken.", "live_email");
    return { handled: "updated", result: { ok: true, status: 200, view: await viewOrThrow(store, caseId) } };
  }
  if (intent.intent === "accept_quote") return { handled: "updated", result: await accept(deps, caseId, { via: "email" }), intent };
  if (q.state === "blocked_chasing" && !m.machine_type) {
    const machine = intent.machine_hint ?? detectMachineType(text);
    if (machine) {
      m.machine_type = machine;
      await store.set(keys.meta(caseId), m);
      const miss = q.missing.find((x) => x.field === "machine_type" && !x.answered_at);
      if (miss) miss.answered_at = now().toISOString();
      await store.set(keys.quote(q.id), q);
      await emit(store, {
        actor: TOM, to: [], kind: "reply_attached", label: `Customer named the machine: ${machine}`,
        ref: { case_id: caseId, quote_id: q.id }, simulated: false, mode: "live_email", correlation_id: caseId, session_id: c.session_id,
      }, now);
      return { handled: "updated", result: await triage(deps, caseId), intent };
    }
  }
  await note(deps, c, q, "Reply attached to the thread. No state change.", "live_email");
  return { handled: "updated", result: { ok: true, status: 200, view: await viewOrThrow(store, caseId) }, intent };
}

/**
 * A Brévane staff mail on the customer's thread (any sender other than the requester).
 * Logged on the case timeline only: no intent extraction, no state change, no reply.
 */
export async function logOfficeReply(deps: TomDeps, caseId: string, email: NormalizedEmail): Promise<"logged" | "duplicate" | "case_not_found"> {
  const { store, now } = ctx(deps);
  if (!email.message_id) return "duplicate";
  if (!(await store.setIfAbsent(keys.inbound(email.message_id), now().toISOString()))) return "duplicate";
  const l = await load(store, caseId);
  if (!l) return "case_not_found";
  const { c, q, m } = l;
  await store.set(keys.msgid(email.message_id), caseId);
  m.message_ids.push(email.message_id);
  m.thread.push({ id: email.message_id, ts: now().toISOString(), from: "office", to: [], kind: "note", text: email.text.slice(0, 4000), simulated: false, label: "Reply on the email thread" });
  await store.set(keys.meta(caseId), m);
  await note(deps, c, q, "Office replied on the thread", "live_email");
  return "logged";
}

async function note(deps: TomDeps, c: Case, q: Quote, label: string, mode: Mode) {
  const { store, now } = ctx(deps);
  await emit(store, {
    actor: TOM, to: [], kind: "note", label, ref: { case_id: c.id, quote_id: q.id }, simulated: false, mode,
    correlation_id: c.id, session_id: c.session_id,
  }, now);
}

async function createCase(
  deps: TomDeps,
  o: {
    caseId: string; sessionId: string; origin: Case["origin"]; text: string; customerEmail?: string;
    inboundMessageId?: string; machineHint?: string | null; branchHint?: Branch | null;
    customerLabel?: string; receivedLabel?: string; skipTriage?: boolean; channel?: Channel;
  },
): Promise<Result> {
  const { store, now } = ctx(deps);
  const u = o.skipTriage ? null : await understandRequest(deps, o.text);
  const ts = now().toISOString();
  const mode: Mode = o.origin === "email" ? "live_email" : "live_on_synthetic_data";
  let code = randomCode();
  while (!(await store.setIfAbsent(keys.code(code), o.caseId))) code = randomCode();
  const seq = await store.incrBy(keys.quoteSeq, 1);
  const quoteId = `Q-2026-L${String(seq).padStart(4, "0")}`;
  const c: Case = {
    id: o.caseId, session_id: o.sessionId, origin: o.origin, created_at: ts,
    customer_label: o.customerLabel ?? (o.origin === "bakery" ? `Bakery visitor ${code.slice(4)}` : `Email requester ${code.slice(4)}`),
    quote_id: quoteId, thread_id: o.inboundMessageId,
  };
  const q: Quote = {
    id: quoteId, case_id: c.id, state: "new", requested_at: ts, value_cents: 0, vat_basis: "HT", lines: [], missing: [], source: "live",
  };
  const m: TomMeta = {
    case_id: c.id, case_code: code,
    branch: u?.branch === "lyon" ? "lyon" : (o.branchHint ?? u?.branch ?? detectBranch(o.text)),
    machine_type: u?.machine_type ?? o.machineHint ?? detectMachineType(o.text),
    machine_label: machineLabel(o.text, u?.machine_type ?? o.machineHint ?? detectMachineType(o.text)),
    channel: o.channel ?? (o.origin === "email" ? "email" : "button"),
    symptom: u?.symptom ?? null, urgency: u?.urgency, replacement: u?.replacement, detail_given: u?.detail_given, understood_via: u?.via,
    request_text: o.text, customer_email: o.customerEmail,
    thread: [{ id: o.inboundMessageId ?? `msg_${crypto.randomUUID()}`, ts, from: "customer", to: [TOM], kind: "inbound", text: o.text, simulated: false }],
    message_ids: o.inboundMessageId ? [o.inboundMessageId] : [],
    send_gen: 0, intake_mode: mode,
  };
  await store.set(keys.case(c.id), c);
  await store.set(keys.quote(q.id), q);
  await store.set(keys.meta(c.id), m);
  const base = { actor: TOM, to: [] as string[], simulated: false, mode, correlation_id: c.id, session_id: c.session_id };
  await emit(store, {
    ...base, kind: "request_received",
    label: o.receivedLabel ?? `Tom received a repair request ${CHANNEL_WORDS[m.channel ?? "button"]}: ${describe(m.machine_type, u?.symptom ?? null, u?.replacement, m.machine_label)}`,
    ref: { case_id: c.id, quote_id: q.id },
  }, now);
  await emit(store, { ...base, kind: "record_created", label: `Tom opened case ${code} and quote ${quoteId}`, ref: { case_id: c.id, quote_id: q.id } }, now);
  if (o.skipTriage) return { ok: true, status: 200, view: await viewOrThrow(store, c.id) };
  return triage(deps, c.id);
}

// ---------- triage, chase, draft ----------

async function triage(deps: TomDeps, caseId: string): Promise<Result> {
  const { store, now, llm } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q, m } = l;
  const mode = m.intake_mode;
  const base = { actor: TOM, simulated: false, mode, correlation_id: c.id, session_id: c.session_id, ref: { case_id: c.id, quote_id: q.id } };
  q.state = "triaging";
  await store.set(keys.quote(q.id), q);

  if (m.replacement && m.machine_type) return draftReplacement(deps, caseId);
  const basis = m.machine_type ? basisFor(deps.data.bases, m.machine_type, m.symptom ?? null) : undefined;
  if (!basis) {
    // Missing fact the customer must give: which machine. Ask only on the email thread; never guess.
    if (!q.missing.some((x) => x.field === "machine_type")) q.missing.push({ field: "machine_type", asked_of: "customer", answered_at: null });
    q.state = "blocked_chasing";
    await store.set(keys.quote(q.id), q);
    await emit(store, { ...base, to: [], kind: "missing_info", label: "Tom needs to know which machine is down before quoting" }, now);
    return { ok: true, status: 200, view: await viewOrThrow(store, caseId) };
  }

  const rates = deps.data.rates;
  await emit(store, {
    ...base, to: [], kind: "data_consulted",
    label: `Tom checked the 2026 rate card and ${basis.sample_visits} past visits on ${MACHINE_EN[basis.machine_type] ?? basis.machine_type}${basis.symptom ? ` (${SYMPTOM_EN[basis.symptom]})` : ""}`,
    sources: [rates.travel[m.branch].source, rates.labour_per_hour[m.branch].source, ...basis.sources],
  }, now);

  const question = QUESTION[m.symptom ?? "general"];
  if (basis.top_ref && !m.detail_given && !q.missing.some((x) => x.field === "part_ref")) {
    const seq = Number(q.id.replace(/\D/g, "").slice(-4)) || 0;
    const tech = pickTechnician(deps.data.roster, m.branch, basis.machine_type, seq);
    q.missing.push({ field: "part_ref", asked_of: tech?.id ?? "unassigned", answered_at: null });
    q.state = "blocked_chasing";
    await store.set(keys.quote(q.id), q);
    await emit(store, {
      ...base, to: [], kind: "missing_info",
      label: `Missing: ${question.customer}. Tom asks a technician ${question.tech}`, sources: [basis.sources[1]],
    }, now);
    const machineWords = m.machine_label ?? MACHINE_EN[basis.machine_type] ?? basis.machine_type;
    const fallback = `${tech?.first_name ?? "Hi"}, a customer reports a ${machineWords}${m.symptom ? ` with ${SYMPTOM_EN[m.symptom]}` : " down"}. Can you tell me ${question.tech}?`;
    const chaseText = await llm.phrase("chase", {
      technician_first_name: tech?.first_name ?? "colleague",
      machine_type: machineWords,
      symptom: m.symptom ? SYMPTOM_EN[m.symptom] : "breakdown",
      question: `Can you tell me ${question.tech}?`,
    }, fallback, await voiceStyle(store, c.session_id));
    m.thread.push({ id: `msg_${crypto.randomUUID()}`, ts: now().toISOString(), from: TOM, to: tech ? [tech.id] : [], kind: "chase", text: chaseText, simulated: true, label: "Internal question" });
    await store.set(keys.meta(c.id), m);
    await emit(store, {
      ...base, simulated: true, mode: "sandbox", to: tech ? [tech.id] : [], kind: "chase_sent",
      label: `Tom asked ${tech?.first_name ?? "a technician"} (${tech?.role ?? "technician"}) ${question.tech}`,
    }, now);
    if (deps.autoAnswer === false) return { ok: true, status: 200, view: await viewOrThrow(store, caseId) };
    return answerChase(deps, caseId);
  }
  return draft(deps, caseId, basis);
}

/** Attach the prepared technician answer. It is labelled "Simulated reply" in the thread and the feed. */
export async function answerChase(deps: TomDeps, caseId: string): Promise<Result> {
  const { store, now } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q, m } = l;
  const basis = m.machine_type ? basisFor(deps.data.bases, m.machine_type, m.symptom ?? null) : undefined;
  const miss = q.missing.find((x) => x.field === "part_ref" && !x.answered_at);
  if (!basis || !miss) return { ok: false, status: 409, error: "no open chase" };
  const item = basis.top_ref ? deps.data.catalogue.get(basis.top_ref) : undefined;
  miss.answered_at = now().toISOString();
  miss.simulated_answer = true;
  await store.set(keys.quote(q.id), q);
  const techId = miss.asked_of.startsWith("human:") ? miss.asked_of : null;
  const tech = techId ? Object.values(deps.data.roster ?? {}).flatMap((r) => [...r.frigo, ...r.cuisine]).find((t) => t.id === techId) : undefined;
  const text = item
    ? `Usually ${item.label.trim()} (${item.ref}). It was fitted on ${basis.top_ref_visits} of ${basis.sample_visits} past visits like this one.`
    : `No single part stands out; quote labour and travel and confirm the part on site.`;
  m.thread.push({ id: `msg_${crypto.randomUUID()}`, ts: now().toISOString(), from: tech?.id ?? "technician", to: [TOM], kind: "reply", text, simulated: true, label: `Reply from ${tech?.first_name ?? "the technician"} (technician)` });
  await store.set(keys.meta(c.id), m);
  await emit(store, {
    actor: tech?.id ?? TOM, to: [TOM], kind: "reply_attached",
    label: `Reply from ${tech?.first_name ?? "the technician"} (technician): ${item ? item.label.trim() : "no single part"}`,
    ref: { case_id: c.id, quote_id: q.id }, simulated: true, mode: "sandbox", correlation_id: c.id, session_id: c.session_id,
    sources: [basis.sources[1]],
  }, now);
  return draft(deps, caseId, basis);
}

function describe(machine: string | null, symptom: Symptom | null, replacement?: boolean, label?: string | null): string {
  const mw = label ?? (machine ? (MACHINE_EN[machine] ?? machine) : "machine");
  if (replacement) return `new ${mw}`;
  return symptom ? `${mw}, ${SYMPTOM_EN[symptom]}` : `${mw} down`;
}

/** A new machine or installation: an estimate from accepted past quotes for that work, shown as a band. */
async function draftReplacement(deps: TomDeps, caseId: string): Promise<Result> {
  const { store, now, llm } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q, m } = l;
  const stat = replacementFor(deps.data.replacements, m.machine_type);
  if (!stat) return draft(deps, caseId, basisFor(deps.data.bases, m.machine_type ?? "", null)!);
  const mw = m.machine_label ?? MACHINE_EN[m.machine_type ?? ""] ?? m.machine_type ?? "machine";
  const source: SourceRef = { file: "commerce/devis.csv", key: `objet=${stat.objet},statut=accepte`, note: `${stat.n} accepted quotes; median ${stat.median_cents / 100}, middle half ${stat.p25_cents / 100} to ${stat.p75_cents / 100}` };
  await emit(store, {
    actor: TOM, to: [], kind: "data_consulted", label: `Tom checked ${stat.n} accepted past quotes for this work`, sources: [source],
    ref: { case_id: c.id, quote_id: q.id }, simulated: false, mode: m.intake_mode, correlation_id: c.id, session_id: c.session_id,
  }, now);
  q.lines = [{
    label: `New ${mw}, supplied and installed (estimate; most accepted quotes for this work were ${eurosGrouped(stat.p25_cents)} to ${eurosGrouped(stat.p75_cents)})`,
    qty: 1, unit_cents: stat.median_cents, source, source_label: `${stat.n} accepted past quotes for this work`,
    note: "Median of accepted quotes; a site visit before the final quote is free (2026 rate card)",
  }];
  return finishDraft(deps, c, q, m, llm, now, `Here is an estimate for a new ${mw}: about ${eurosGrouped(stat.median_cents)} excl. VAT. Most similar jobs were ${eurosGrouped(stat.p25_cents)} to ${eurosGrouped(stat.p75_cents)}. A free site visit fixes the final price. Reply "I accept" to book the visit. This quote is not a commercial offer.`);
}

type LabourBasis = Pick<Basis, "labour_hours" | "median_onsite_min" | "sample_visits" | "sources"> & { top_ref_visits?: number };
export function quoteLines(data: TomData, branch: Branch, profile: LabourBasis, partRef: string | null): QuoteLine[] {
  const r = data.rates;
  const lines: QuoteLine[] = [
    { label: `Travel (flat fee, ${branch === "paris" ? "Île-de-France" : "Lyon"})`, qty: 1, unit_cents: r.travel[branch].cents, source: r.travel[branch].source, source_label: "2026 rate card" },
    {
      label: `Labour, ${profile.labour_hours} h (median ${profile.median_onsite_min} min on site over ${profile.sample_visits} similar visits; billed per half-hour started, 1 h minimum)`,
      qty: profile.labour_hours, unit_cents: r.labour_per_hour[branch].cents, source: r.labour_per_hour[branch].source,
      source_label: `2026 rate card (${branch === "paris" ? "Île-de-France" : "Lyon"}); hours from ${profile.sample_visits} past visits on this machine type`,
    },
  ];
  const item = partRef ? data.catalogue.get(partRef) : undefined;
  if (item) {
    lines.push({
      label: `${item.label.trim()} (${item.ref})`, qty: 1, unit_cents: item.sale_cents,
      source: { file: "stock/catalogue_pieces.csv", key: item.ref, note: "prix_vente_ht" },
      source_label: profile.top_ref_visits ? `Parts catalogue; fitted on ${profile.top_ref_visits} of ${profile.sample_visits} past visits` : "Parts catalogue",
    });
  }
  return lines;
}
export const lineTotal = (l: QuoteLine) => Math.round(l.qty * l.unit_cents);

async function draft(deps: TomDeps, caseId: string, basis: Basis): Promise<Result> {
  const { store, now, llm } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q, m } = l;
  q.lines = quoteLines(deps.data, m.branch, basis, basis.top_ref);
  const total = q.lines.reduce((s, x) => s + lineTotal(x), 0);
  const what = describe(m.machine_type, m.symptom ?? null, false, m.machine_label);
  const ask = m.detail_given ? "" : ` To confirm the part, please send ${QUESTION[m.symptom ?? "general"].customer}.`;
  const fallback = `Here is a quote for your ${what}: ${euros(total)} excl. VAT (travel, ${basis.labour_hours} h labour${basis.top_ref ? " and the usual part" : ""}).${ask} Reply "I accept" to go ahead. This quote is not a commercial offer.`;
  return finishDraft(deps, c, q, m, llm, now, fallback);
}

async function finishDraft(deps: TomDeps, c: Case, q: Quote, m: TomMeta, llm: Llm, now: () => Date, fallback: string): Promise<Result> {
  const { store } = ctx(deps);
  q.value_cents = q.lines.reduce((s, x) => s + lineTotal(x), 0);
  q.state = "ready_for_review";
  q.ready_at = now().toISOString();
  q.pdf_url = `/api/cases/${c.id}/pdf`;
  await store.set(keys.quote(q.id), q);
  const what = describe(m.machine_type, m.symptom ?? null, m.replacement, m.machine_label);
  const cover = await llm.phrase("cover_note", { machine_and_problem: what, total_excl_vat: euros(q.value_cents), how_to_accept: 'reply "I accept"', disclaimer: "This quote is not a commercial offer", message_to_keep: fallback }, fallback, await voiceStyle(store, c.session_id));
  m.thread.push({ id: `draft_${q.id}`, ts: q.ready_at, from: TOM, to: ["customer"], kind: "outbound", text: cover, simulated: false, label: "Draft, awaiting review" });

  const approvalId = `appr_${q.id}`;
  const item: ApprovalItem = {
    id: approvalId, kind: "quote", title: `Quote ${q.id} for ${c.customer_label}: ${what}`,
    owner: TOM, amount_cents: q.value_cents,
    evidence: q.lines.map((x) => x.source).filter((s): s is SourceRef => Boolean(s)),
    on_approve: c.origin === "email" && deps.email
      ? "Tom emails the PDF quote to the original requester on the same thread. Nothing else is sent."
      : "The quote is marked approved and goes to Dispatch. No email is sent.",
    // Live email cases belong to the operator, not a visitor session: the card goes to the shared queue.
    state: "pending", session_id: c.origin === "email" ? null : c.session_id, ref: { quote_id: q.id },
  };
  await addApproval(store, item);
  m.approval_id = approvalId;
  await store.set(keys.meta(c.id), m);
  await emit(store, {
    actor: TOM, to: [], kind: "draft_ready", label: `Tom drafted quote ${q.id} for the ${what}: ${euros(q.value_cents)} excl. VAT, ready for review`,
    ref: { case_id: c.id, quote_id: q.id, item_id: approvalId }, simulated: false, mode: m.intake_mode,
    correlation_id: c.id, session_id: c.session_id, sources: item.evidence,
  }, now);
  return { ok: true, status: 200, view: await viewOrThrow(store, c.id) };
}

// ---------- review ----------

type Decision = { decision: "approved" | "rejected"; ts: string; by: string; reason?: string };

async function decide(deps: TomDeps, caseId: string, d: "approved" | "rejected", by: string, reason?: string): Promise<Result | { won: true; c: Case; q: Quote; m: TomMeta }> {
  const { store, now } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q } = l;
  const prior = await store.get<Decision>(keys.decision(q.id));
  if (!prior && q.state !== "ready_for_review") return { ok: false, status: 409, error: `quote is ${q.state}, not ready_for_review`, view: await viewOrThrow(store, caseId) };
  const won = !prior && (await store.setIfAbsent<Decision>(keys.decision(q.id), { decision: d, ts: now().toISOString(), by, reason }));
  if (!won) {
    const existing = prior ?? (await store.get<Decision>(keys.decision(q.id)));
    if (existing?.decision === d) return { ok: true, status: 200, already: true, view: await viewOrThrow(store, caseId) };
    return { ok: false, status: 409, error: `quote already ${existing?.decision}`, view: await viewOrThrow(store, caseId) };
  }
  return { won: true, c, q, m: l.m };
}

/** Approve once (unique action key), then send. A repeat approve is a no-op, except that it retries a failed send. */
export async function approve(deps: TomDeps, caseId: string, by = "operator"): Promise<Result> {
  const { store, now } = ctx(deps);
  const r = await decide(deps, caseId, "approved", by);
  if (!("won" in r)) {
    if (r.ok && r.view.quote.state === "approved") return sendQuote(deps, caseId); // retry after a failed send
    return r;
  }
  const { c, q, m } = r;
  q.state = "approved";
  await store.set(keys.quote(q.id), q);
  if (m.approval_id) {
    const a = await store.get<ApprovalItem>(keys.approval(m.approval_id));
    if (a) await store.set(keys.approval(a.id), { ...a, state: "approved" });
  }
  await emit(store, {
    actor: by, to: [TOM], kind: "approved", label: `Quote ${q.id} approved for sending`,
    ref: { case_id: c.id, quote_id: q.id, item_id: m.approval_id }, simulated: false, mode: m.intake_mode,
    correlation_id: c.id, session_id: c.session_id,
  }, now);
  await ledgerOnce(store, {
    idempotency_key: `quote_approved:${q.id}`, category: "pipeline", amount_cents: q.value_cents,
    label: "Value of work actioned: quote approved", ts: now().toISOString(), session_id: c.session_id,
  });
  return sendQuote(deps, caseId);
}

async function ledgerOnce(store: Store, e: Omit<LedgerEvent, "id">) {
  await recordLedger(store, { id: `led_${e.idempotency_key}`, ...e });
}

export async function reject(deps: TomDeps, caseId: string, by = "operator", reason = ""): Promise<Result> {
  const { store, now } = ctx(deps);
  const r = await decide(deps, caseId, "rejected", by, reason);
  if (!("won" in r)) return r;
  const { c, q, m } = r;
  q.state = "rejected";
  await store.set(keys.quote(q.id), q);
  if (m.approval_id) {
    const a = await store.get<ApprovalItem>(keys.approval(m.approval_id));
    if (a) await store.set(keys.approval(a.id), { ...a, state: "rejected" });
  }
  await emit(store, {
    actor: by, to: [TOM], kind: "rejected", label: `Quote ${q.id} rejected${reason ? `: ${reason.slice(0, 120)}` : ""}`,
    ref: { case_id: c.id, quote_id: q.id, item_id: m.approval_id }, simulated: false, mode: m.intake_mode,
    correlation_id: c.id, session_id: c.session_id,
  }, now);
  return { ok: true, status: 200, view: await viewOrThrow(store, caseId) };
}

/** Send an approved quote. Sandbox unless an email adapter is injected and the case came by email. Never sends twice. */
export async function sendQuote(deps: TomDeps, caseId: string): Promise<Result> {
  const { store, now } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q, m } = l;
  if (q.state !== "approved") {
    if (q.state === "sent" || q.state === "accepted" || q.state === "booked") return { ok: true, status: 200, already: true, view: await viewOrThrow(store, caseId) };
    return { ok: false, status: 409, error: `quote is ${q.state}` };
  }
  const base = { actor: TOM, to: [] as string[], ref: { case_id: c.id, quote_id: q.id }, correlation_id: c.id, session_id: c.session_id };
  const live = c.origin === "email" && deps.email && m.customer_email;

  if (!live) {
    if (!(await store.setIfAbsent(keys.send(q.id, "sandbox"), now().toISOString()))) return { ok: true, status: 200, already: true, view: await viewOrThrow(store, caseId) };
    q.state = "sent";
    q.sent_simulated = true;
    m.sent_simulated_at = now().toISOString();
    await store.set(keys.quote(q.id), q);
    await store.set(keys.meta(c.id), m);
    await emit(store, { ...base, kind: "sent", label: `Quote ${q.id} marked approved; no email sent`, simulated: true, mode: "sandbox" }, now);
    return { ok: true, status: 200, view: await viewOrThrow(store, caseId) };
  }

  const gen = m.send_gen;
  if (!(await store.setIfAbsent(keys.send(q.id, gen), now().toISOString()))) return { ok: true, status: 200, already: true, view: await viewOrThrow(store, caseId) };
  const domain = deps.mailDomain ?? process.env.TOM_MAIL_DOMAIN ?? "tom.invalid";
  const messageId = `<${q.id.toLowerCase()}.${gen}.${c.id.slice(5, 13)}@${domain}>`;
  const cover = [...m.thread].reverse().find((t) => t.kind === "outbound")?.text ?? "";
  const lastInbound = [...m.message_ids].reverse()[0];
  try {
    const view = await viewOrThrow(store, caseId);
    await deps.email!.send({
      to: m.customer_email!,
      subject: `Quote ${q.id} [${m.case_code}]`,
      text: /not a commercial offer/i.test(cover) ? cover : `${cover}\n\nThis quote is not a commercial offer.`,
      message_id: messageId,
      in_reply_to: lastInbound,
      references: m.message_ids.slice(-10),
      attachments: [{ filename: `${q.id}.pdf`, content: renderQuotePdf(view), content_type: "application/pdf" }],
      idempotency_key: keys.send(q.id, gen),
      case_id: c.id,
    });
  } catch (err) {
    m.send_gen = gen + 1;
    m.last_send_error = String((err as Error)?.message ?? err).slice(0, 200);
    await store.set(keys.meta(c.id), m);
    await emit(store, { ...base, kind: "note", label: `Send of ${q.id} failed; still approved, safe to retry`, simulated: false, mode: "live_email" }, now);
    return { ok: false, status: 409, error: "send failed; retry with approve", view: await viewOrThrow(store, caseId) };
  }
  q.state = "sent";
  q.sent_at = now().toISOString();
  m.message_ids.push(messageId);
  m.last_send_error = undefined;
  m.thread.push({ id: messageId, ts: q.sent_at, from: TOM, to: ["customer"], kind: "outbound", text: cover, simulated: false, label: "Sent by email" });
  await store.set(keys.msgid(messageId), c.id);
  await store.set(keys.quote(q.id), q);
  await store.set(keys.meta(c.id), m);
  await emit(store, { ...base, kind: "sent", label: `Tom emailed quote ${q.id} to the requester`, simulated: false, mode: "live_email" }, now);
  return { ok: true, status: 200, view: await viewOrThrow(store, caseId) };
}

/** Customer acceptance (button or matching email reply). Sandbox only. Hands the job to Dispatch once. */
export async function accept(deps: TomDeps, caseId: string, o: { via: "button" | "email" } = { via: "button" }): Promise<Result> {
  const { store, now } = ctx(deps);
  const l = await load(store, caseId);
  if (!l) return { ok: false, status: 404, error: "case not found" };
  const { c, q, m } = l;
  if (q.state !== "sent") {
    if (q.state === "accepted" || q.state === "booked") return { ok: true, status: 200, already: true, view: await viewOrThrow(store, caseId) };
    return { ok: false, status: 409, error: `quote is ${q.state}, not sent`, view: await viewOrThrow(store, caseId) };
  }
  // Server-side gate: only a quote a person approved (decision record) and that was sent can be accepted.
  if ((await store.get<Decision>(keys.decision(q.id)))?.decision !== "approved") {
    return { ok: false, status: 409, error: "quote has no human approval", view: await viewOrThrow(store, caseId) };
  }
  if (!(await store.setIfAbsent(keys.accept(q.id), now().toISOString()))) return { ok: true, status: 200, already: true, view: await viewOrThrow(store, caseId) };
  q.state = "accepted";
  await store.set(keys.quote(q.id), q);
  const mode: Mode = o.via === "email" ? "live_email" : "sandbox";
  const base = { correlation_id: c.id, session_id: c.session_id };
  await emit(store, {
    ...base, actor: TOM, to: [DISPATCH], kind: "accepted", label: `Customer accepted ${q.id} (${o.via === "email" ? "by email reply" : "in the app"}); the job goes to Dispatch`,
    ref: { case_id: c.id, quote_id: q.id }, simulated: mode === "sandbox", mode,
  }, now);
  const profile = m.machine_type ? deps.data.profiles.get(m.machine_type) : undefined;
  const basis = m.machine_type ? basisFor(deps.data.bases, m.machine_type, m.symptom ?? null) : undefined;
  const h: Handoff = {
    id: `hof_${q.id}`, from: TOM, to: DISPATCH, correlation_id: c.id, kind: "accepted_job",
    payload: {
      case_id: c.id, quote_id: q.id, branch: m.branch, machine_type: m.machine_type,
      labour_hours: basis?.labour_hours ?? profile?.labour_hours ?? null, value_cents: q.value_cents,
      technician_hint: profile?.top_technician?.id ?? null, sent_simulated: Boolean(q.sent_simulated),
    },
    created_at: now().toISOString(), consumed_at: null, session_id: c.session_id,
  };
  if (await store.setIfAbsent(keys.handoff(h.id), h)) {
    await store.push(keys.handoffs(DISPATCH), h.id);
    await emit(store, {
      ...base, actor: TOM, to: [DISPATCH], kind: "handoff", label: `Tom handed the accepted job to Dispatch`,
      ref: { case_id: c.id, quote_id: q.id, handoff_id: h.id }, simulated: true, mode: "sandbox",
    }, now);
  }
  return { ok: true, status: 200, view: await viewOrThrow(store, caseId) };
}
