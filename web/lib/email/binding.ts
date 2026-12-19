// Case binding: short codes, thread lookup and the one verified sender per case.
import type { Case, Store } from "../contract";
import { CODE_ALPHABET } from "./normalize";
import type { CaseBinding, CaseThread, NormalizedEmail, PickupKind } from "./types";

/** Participants of a thread: authenticated senders who have written on it. Old threads fall back to `sender`. */
export function participantsOf(thread: CaseThread): string[] {
  return thread.participants?.length ? thread.participants : thread.sender ? [thread.sender] : [];
}

export const keys = {
  code: (code: string) => `email:code:${code.toUpperCase()}`,
  caseCode: (caseId: string) => `email:case_code:${caseId}`,
  thread: (caseId: string) => `email:thread:${caseId}`,
  mid: (messageId: string) => `email:mid:${messageId.toLowerCase()}`,
  seen: (messageId: string) => `email:seen:${messageId.toLowerCase()}`,
  outbound: (key: string) => `email:out:${key}`,
  log: "email:log",
};

export function randomCode(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = rand(6);
  let s = "";
  for (const b of bytes) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return s;
}

/** Return the case's short code, minting one on first call. The code is what the visitor puts in the subject. */
export async function codeForCase(
  store: Store,
  caseId: string,
  sessionId: string,
  opts: { now?: () => Date; rand?: (n: number) => Uint8Array } = {},
): Promise<CaseBinding> {
  const existing = await store.get<string>(keys.caseCode(caseId));
  if (existing) {
    const b = await store.get<CaseBinding>(keys.code(existing));
    if (b) return b;
  }
  for (let i = 0; i < 5; i++) {
    const code = randomCode(opts.rand);
    const binding: CaseBinding = { code, case_id: caseId, session_id: sessionId, created_at: (opts.now?.() ?? new Date()).toISOString() };
    if (await store.setIfAbsent(keys.code(code), binding)) {
      if (await store.setIfAbsent(keys.caseCode(caseId), code)) return binding;
      // Another call minted a code for this case first. Use that one.
      const won = await store.get<string>(keys.caseCode(caseId));
      const b = won ? await store.get<CaseBinding>(keys.code(won)) : null;
      if (b) return b;
    }
  }
  throw new Error("could not mint a unique case code");
}

/** Subject line the visitor uses so the email binds to their case. */
export function subjectWithCode(code: string, label = "Quote request"): string {
  return `${label} [KAO-${code}]`;
}

export type BindResult =
  | { ok: true; case_id: string; session_id: string; thread: CaseThread; created: boolean; via: "thread" | "code" | "new_case" }
  | { ok: false; reason: "other_sender" | "code_claimed" | "unknown_code" | "no_case" };

export interface BindDeps {
  store: Store;
  pickup?: PickupKind;
  now?: () => Date;
  /** Create a case for an email with no code and no thread. Omit to refuse such emails. */
  createCase?: (email: NormalizedEmail) => Promise<{ case_id: string; session_id: string }>;
}

async function caseFromThreadIds(store: Store, email: NormalizedEmail): Promise<string | null> {
  const ids = [email.in_reply_to, ...(email.references ?? []).slice().reverse()].filter((x): x is string => !!x);
  for (const id of ids) {
    const caseId = await store.get<string>(keys.mid(id));
    if (caseId) return caseId;
  }
  return null;
}

/**
 * Bind an accepted inbound email to exactly one case. The caller has already checked SPF/DKIM/DMARC.
 * 1. A reply on a known thread (In-Reply-To / References) binds to that case, whoever sends it.
 * 2. A short code in the subject binds to its case (fallback when a client drops the thread headers).
 * 3. Otherwise `createCase` makes a new case, if given.
 * The sender becomes a thread participant. Only participants can receive outbound mail.
 */
export async function bindEmail(email: NormalizedEmail, deps: BindDeps): Promise<BindResult> {
  const { store } = deps;
  const now = (deps.now?.() ?? new Date()).toISOString();

  const threadCase = await caseFromThreadIds(store, email);
  if (threadCase) {
    const thread = await store.get<CaseThread>(keys.thread(threadCase));
    if (thread) {
      return { ok: true, case_id: thread.case_id, session_id: thread.session_id, thread: await appendInbound(store, thread, email, now), created: false, via: "thread" };
    }
  }

  let target: { case_id: string; session_id: string; via: "code" | "new_case" } | null = null;
  if (email.case_code) {
    const b = await store.get<CaseBinding>(keys.code(email.case_code));
    if (!b) return { ok: false, reason: "unknown_code" };
    target = { case_id: b.case_id, session_id: b.session_id, via: "code" };
  } else if (deps.createCase) {
    target = { ...(await deps.createCase(email)), via: "new_case" };
  }
  if (!target) return { ok: false, reason: "no_case" };

  const fresh: CaseThread = {
    case_id: target.case_id,
    session_id: target.session_id,
    sender: email.from,
    participants: [email.from],
    last_sender: email.from,
    ...(deps.pickup ? { pickup: deps.pickup } : {}),
    subject: email.subject,
    message_ids: [],
    last_inbound_id: email.message_id,
    updated_at: now,
  };
  const created = await store.setIfAbsent(keys.thread(target.case_id), fresh);
  const thread = created ? fresh : await store.get<CaseThread>(keys.thread(target.case_id));
  if (!thread) return { ok: false, reason: "no_case" };
  return { ok: true, case_id: target.case_id, session_id: target.session_id, thread: await appendInbound(store, thread, email, now), created, via: target.via };
}

async function appendInbound(store: Store, thread: CaseThread, email: NormalizedEmail, now: string): Promise<CaseThread> {
  const participants = participantsOf(thread);
  const next: CaseThread = {
    ...thread,
    participants: participants.includes(email.from) ? participants : [...participants, email.from].slice(-10),
    last_sender: email.from,
    message_ids: thread.message_ids.includes(email.message_id) ? thread.message_ids : [...thread.message_ids, email.message_id].slice(-50),
    last_inbound_id: email.message_id,
    updated_at: now,
  };
  await store.set(keys.thread(thread.case_id), next);
  await store.set(keys.mid(email.message_id), thread.case_id);
  return next;
}

/** Record an outbound Message-ID on the thread so the visitor's reply binds back. */
export async function appendOutbound(store: Store, caseId: string, messageId: string, now: string): Promise<void> {
  const thread = await store.get<CaseThread>(keys.thread(caseId));
  if (!thread) return;
  if (!thread.message_ids.includes(messageId)) {
    await store.set(keys.thread(caseId), { ...thread, message_ids: [...thread.message_ids, messageId].slice(-50), updated_at: now });
  }
  await store.set(keys.mid(messageId), caseId);
}

/** Default case creation for email without a code: a new email-origin case in its own session. */
export function defaultCreateCase(store: Store, now: () => Date = () => new Date()) {
  return async (email: NormalizedEmail) => {
    const id = `case_email_${randomCode().toLowerCase()}`;
    const session_id = `email_${randomCode().toLowerCase()}`;
    const c: Case = { id, session_id, origin: "email", created_at: now().toISOString(), customer_label: "Email visitor" };
    await store.set(`case:${id}`, c);
    void email;
    return { case_id: id, session_id };
  };
}
