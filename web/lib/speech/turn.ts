// One spoken turn: transcript in, Tom's pipeline runs, reply text out.
// The transcript is untrusted data, handled like an inbound email: the model only classifies it into a fixed schema.
import { accept, getCaseView, intakeBakery, keys, type CaseView, type TomDeps } from "../tom/machine";
import { ruleIntent, type EmailIntent } from "../tom/llm";
import { replyText, type Lang, type SpokenAction } from "./reply";

export const MAX_TRANSCRIPT_CHARS = 1500;

export interface TurnResult {
  transcript: string;
  language: Lang;
  intent: EmailIntent | "none";
  action: SpokenAction;
  reply: string;
  case_id: string | null;
  view: CaseView | null;
}

// Words that mean "my machine broke" even when the model says "other" (for example a greeting first).
const PROBLEM = /(panne|broke|broken|died|dead|freezer|fridge|congélateur|congelateur|frigo|chambre froide|boulanger|bakery|ne marche|ne fonctionne|répar|repair|quote|devis|fuit|leak)/i;

export async function runTurn(deps: TomDeps, sessionId: string, rawText: string, lang: Lang): Promise<TurnResult> {
  const transcript = rawText.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, MAX_TRANSCRIPT_CHARS);
  const done = (action: SpokenAction, intent: TurnResult["intent"], view: CaseView | null): TurnResult => {
    return { transcript, language: lang, intent, action, reply: replyText(action, view, lang), case_id: view?.case.id ?? null, view };
  };
  if (!transcript) return done("no_speech", "none", null);

  const caseId = await deps.store.get<string>(keys.sessionCase(sessionId));
  const existing = caseId ? await getCaseView(deps.store, caseId) : null;
  const extracted = deps.llm
    ? await deps.llm.extractIntent("Speech transcript", transcript)
    : ruleIntent("", transcript);
  const intent = extracted.intent;

  if (!existing) {
    if (intent === "new_request" || PROBLEM.test(transcript) || extracted.machine_hint) {
      // The demo scenario: the bakery freezer case, built by Tom's real pipeline.
      const r = await intakeBakery(deps, sessionId);
      return done(r.ok ? "opened" : "need_more", intent, r.ok ? r.view : null);
    }
    return done("need_more", intent, null);
  }

  if (intent === "accept_quote") {
    const r = await accept(deps, existing.case.id, { via: "button" });
    if (r.ok) return done("accepted", intent, r.view);
    return done("accept_not_ready", intent, r.view ?? existing);
  }
  if (intent === "decline_quote") return done("decline_noted", intent, existing);
  return done("status", intent, existing);
}
