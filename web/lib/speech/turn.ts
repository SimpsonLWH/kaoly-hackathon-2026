// One typed or spoken turn to the AI team: text in, the right AI employee's pipeline runs, reply text out.
// Routing is the home composer's keyword list (team.ts). The transcript is untrusted data: for quotes the model only
// classifies it into a fixed schema; every other answer is written by code or by the guarded wiki answerer.
import { accept, getCaseView, intakeRequest, keys, type CaseView, type TomDeps } from "../tom/machine";
import { ruleIntent, type EmailIntent } from "../tom/llm";
import { detectMachine } from "../tom/understand";
import { quoteCard, replyText, type Lang, type SpokenAction } from "./reply";
import type { Card } from "./card";
import { keyFromRole } from "../askhire/service";
import type { ChoiceKey } from "../hire/evidence";
import {
  HIRE_RE,
  TEAM,
  YES_RE,
  askCompany,
  blockedParts,
  dispatchStatus,
  findBottlenecks,
  hireForBottleneckTurn,
  hirePartsCoordinator,
  routeText,
  unbilledVisits,
  type Member,
  type TeamResult,
  type Who,
} from "./team";

export const MAX_TRANSCRIPT_CHARS = 1500;
const HIRE_WINDOW_MS = 5 * 60_000;
const hireKey = (sid: string) => `speech:hire_pending:${sid}`;
const roleHireKey = (sid: string) => `speech:role_hire_pending:${sid}`;

export type TeamAction = SpokenAction | "answered" | "team" | "hire_confirm" | "hired";

export interface TurnResult {
  transcript: string;
  language: Lang;
  intent: EmailIntent | "none";
  action: TeamAction;
  reply: string;
  case_id: string | null;
  view: CaseView | null;
  employee: Member;
  employee_name: string;
  employee_role: string;
  /** Details for the screen; the reply text never reads them. */
  card: Card | null;
}

// Words that mean "my machine broke" even when the model says "other" (for example a greeting first).
const PROBLEM = /(panne|broke|broken|died|\bdead\b|(is|are|'s) gone\b|(est|sont) mort|freezer|fridge|congélateur|congelateur|frigo|chambre froide|cold room|door seal|joint de porte|boulanger|bakery|ne marche|ne fonctionne|répar|repair|quote|devis|fuit|leak)/i;
const WHO: Who[] = ["tom", "billing", "dispatch", "parts", "bottleneck", "ask"];

/** `route` is the home composer's pick (routeRequest in the UI) when the browser sends one; else the same rules run here. */
export async function runTurn(deps: TomDeps, sessionId: string, rawText: string, lang: Lang, route?: string | null, requestId?: string | null, channel: "voice" | "chat" = "chat"): Promise<TurnResult> {
  const transcript = rawText.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, MAX_TRANSCRIPT_CHARS);
  const base = (employee: Member) => ({ transcript, language: lang, employee, employee_name: TEAM[employee].name, employee_role: TEAM[employee].role[lang] });
  const done = (action: SpokenAction, intent: TurnResult["intent"], view: CaseView | null): TurnResult => {
    return { ...base("tom"), intent, action, reply: replyText(action, view, lang), case_id: view?.case.id ?? null, view, card: view ? quoteCard(view, lang) : null };
  };
  const team = (action: TeamAction, r: TeamResult): TurnResult => ({ ...base(r.employee), intent: "none", action, reply: r.say, case_id: null, view: null, card: r.card });
  if (!transcript) return done("no_speech", "none", null);

  // A yes right after "hire the Parts coordinator?" hires it. Nothing else does.
  const pending = await deps.store.get<number>(hireKey(sessionId));
  if (pending && Date.now() - pending < HIRE_WINDOW_MS && YES_RE.test(transcript)) {
    await deps.store.set(hireKey(sessionId), 0);
    return team("hired", await hirePartsCoordinator(sessionId, true, lang));
  }

  // Same for "hire the warranty (or renewals) assistant?".
  const rolePending = await deps.store.get<{ key: ChoiceKey; at: number }>(roleHireKey(sessionId));
  if (rolePending?.at && Date.now() - rolePending.at < HIRE_WINDOW_MS && YES_RE.test(transcript)) {
    await deps.store.set(roleHireKey(sessionId), { key: rolePending.key, at: 0 });
    return team("hired", await hireForBottleneckTurn(rolePending.key, true, lang));
  }
  const roleKey = HIRE_RE.test(transcript) ? keyFromRole(transcript) : null;
  if (roleKey === "warranty" || roleKey === "renewals") {
    await deps.store.set(roleHireKey(sessionId), { key: roleKey, at: Date.now() });
    return team("hire_confirm", await hireForBottleneckTurn(roleKey, false, lang));
  }

  const caseId = await deps.store.get<string>(keys.sessionCase(sessionId));
  const existing = caseId ? await getCaseView(deps.store, caseId) : null;
  const who: Who = WHO.includes(route as Who) ? (route as Who) : routeText(transcript);
  const short = transcript.split(/\s+/).length <= 3;

  if (who === "parts" && HIRE_RE.test(transcript)) {
    await deps.store.set(hireKey(sessionId), Date.now());
    return team("hire_confirm", await hirePartsCoordinator(sessionId, false, lang));
  }
  if (who === "bottleneck") return team("team", await findBottlenecks(lang));
  if (who === "billing") return team("team", await unbilledVisits(sessionId, lang));
  if (who === "dispatch") return team("team", await dispatchStatus(sessionId, lang));
  if (who === "parts") return team("team", await blockedParts(lang));
  // A company question, unless it is a short follow-up ("I accept", "et alors ?") on this visitor's open quote.
  if (who === "ask" && !(existing && short)) return team("answered", await askCompany(transcript, lang));

  const extracted = deps.llm ? await deps.llm.extractIntent("Speech transcript", transcript) : ruleIntent("", transcript);
  const intent = extracted.intent;

  const describesRepair = intent === "new_request" || PROBLEM.test(transcript) || Boolean(extracted.machine_hint);
  // A composer send (own request id) that describes a breakdown, or a new description naming a machine, opens a new
  // case priced from what was said. Short follow-ups ("I accept") stay on the open case.
  if (describesRepair && (!existing || (intent !== "accept_quote" && detectMachine(transcript) && (requestId || !short)))) {
    const r = await intakeRequest(deps, sessionId, transcript, { requestId, channel });
    return done(r.ok ? "opened" : "need_more", intent, r.ok ? r.view : null);
  }
  if (!existing) return done("need_more", intent, null);

  if (intent === "accept_quote") {
    const r = await accept(deps, existing.case.id, { via: "button" });
    if (r.ok) return done("accepted", intent, r.view);
    return done("accept_not_ready", intent, r.view ?? existing);
  }
  if (intent === "decline_quote") return done("decline_noted", intent, existing);
  return done("status", intent, existing);
}
