// The AI team behind the voice call and the typed "Type to the team" box.
// One keyword router (the same rules as the home composer in ui/src/backend/live-threads.ts) picks the AI employee,
// and each answer below is written by code from that employee's real data. The voice model only rephrases "say".
import { askWiki } from "../wiki/ask";
import { getBillingAnalysis } from "../billing/load";
import { getBillingStore } from "../billing/storeProvider";
import { listItems } from "../billing/service";
import { buildCalendar, findDoubleBookings } from "../dispatch/availability";
import { DISPATCH_ID, K, listHandoffs } from "../dispatch/events";
import { consumePending } from "../dispatch/consume";
import { hireParts } from "../parts/hire";
import { summarize } from "../parts/match";
import { loadTables, store } from "../parts/runtime";
import { sanitize } from "../guard";
import type { CalendarRecord, Handoff } from "../contract";
import type { Lang } from "./reply";

export type Who = "tom" | "billing" | "dispatch" | "parts" | "ask";
export type Member = Exclude<Who, "ask">;

export const TEAM: Record<Member, { id: string; name: string; role: { en: string; fr: string } }> = {
  tom: { id: "emp_tom_01", name: "Tom", role: { en: "Repair quotes", fr: "Devis de réparation" } },
  billing: { id: "emp_billing_01", name: "Billing chaser", role: { en: "Invoices", fr: "Factures" } },
  dispatch: { id: "emp_dispatch_01", name: "Dispatch", role: { en: "Scheduling", fr: "Planning" } },
  parts: { id: "emp_parts_01", name: "Parts coordinator", role: { en: "Parts", fr: "Pièces" } },
};

// Same order and words as RULES in ui/src/backend/live-threads.ts. Keep the two lists equal.
const RULES: [Who, RegExp][] = [
  // A clear repair request starts a quote, even when phrased as a question.
  ["tom", /\b(broke|broken|died|not working|stopped working|not cooling|ne marche|ne fonctionne|en panne|repair (a|an|my|our|the)\b|r[ée]parer (un|une|le|la|mon|ma|notre))/i],
  // Any other question goes to Ask the company before the keyword rules below.
  ["ask", /^(?!\s*(?:can|could|would|will) you\b|\s*please\b|\s*(?:pouvez|pourriez|peux|pourrais)[- ])(?:\s*(?:why|how|what|which|who|when|where|do|does|did|is|are|was|were|can|could|should|have|has|pourquoi|comment|combien|quel|quelle|quels|quelles|qui|quand|o[uù]|est-ce|avons-nous|a-t-on|y a-t-il)\b|.*\?\s*$)/i],
  ["billing", /\b(invoic|factur|billing|bill\b|unpaid|impay|overdue|en retard|relance|reminder|payment|paiement|cash)/i],
  [
    "dispatch",
    /\b(schedul|planning|planif|technician|technicien|slot|cr[ée]neau|booking|book\b|r[ée]serv|rendez-vous|calendar|calendrier|dispatch|agenda)/i,
  ],
  ["parts", /\b(parts?\b|pi[èe]ces?\b|stock|blocked|bloqu|en attente|warehouse|entrep[oô]t|magasin|spare)/i],
  [
    "tom",
    /\b(quote|quotation|devis|repair|r[ée]par|broken|broke|breakdown|panne|freezer|cong[ée]lateur|fridge|frigo|chambre froide|cold room|leak|fuite|not cooling|refroidit|died|en panne)/i,
  ],
];

/** The AI employee a request goes to. Nothing matched: a company question. */
export function routeText(text: string): Who {
  for (const [who, rule] of RULES) if (rule.test(text)) return who;
  return "ask";
}

/** The employee who answers a company question: the one whose domain the words name, else Tom. */
export function answererFor(text: string): Member {
  for (const [who, rule] of RULES) if (who !== "ask" && rule.test(text)) return who;
  return "tom";
}

export const HIRE_RE = /\b(hire|embauch|recrut)/i;
export const YES_RE = /^\s*(yes|yeah|yep|sure|ok|okay|confirm|go ahead|do it|oui|d'accord|vas-y|allez-y|confirme)\b/i;

export interface TeamResult {
  ok: boolean;
  say: string;
  employee: Member;
  employee_name: string;
  employee_role: string;
  demo_notice: string;
}

const DEMO = "Nothing is sent to a technician and nothing is charged.";

export function teamResult(employee: Member, say: string, lang: Lang, ok = true): TeamResult {
  return { ok, say, employee, employee_name: TEAM[employee].name, employee_role: TEAM[employee].role[lang], demo_notice: DEMO };
}

const euros = (cents: number, lang: Lang) =>
  `${Math.round(cents / 100).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB")} euros`;

/** A company-brain answer, cleaned for speech: citation markers and markdown removed. */
export async function askCompany(question: string, lang: Lang): Promise<TeamResult> {
  const q = sanitize(question, 500).trim();
  const who = answererFor(q);
  if (!q) return teamResult(who, lang === "fr" ? "Quelle est votre question ?" : "What is your question?", lang, false);
  const r = await askWiki(q, who === "tom" ? {} : { employee: TEAM[who].id });
  const say = String(r.answer ?? "")
    .replace(/\s?\[[a-z0-9-]+#[^\]]*\]/g, "")
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 900);
  return teamResult(who, say || (lang === "fr" ? "Je n'ai pas trouvé de réponse." : "I found no answer."), lang, Boolean(say));
}

export async function unbilledVisits(sessionId: string | null, lang: Lang): Promise<TeamResult> {
  const a = getBillingAnalysis();
  const page = await listItems(getBillingStore(), a, { limit: 3, session_id: sessionId });
  const fr = lang === "fr";
  const top = page.items.map(({ row }) => {
    const r = row as { client?: string; visit_date?: string; amount_cents?: number };
    return fr
      ? `${r.client ?? "client"}, visite du ${r.visit_date ?? "?"}, environ ${euros(r.amount_cents ?? 0, lang)}`
      : `${r.client ?? "client"}, visit on ${r.visit_date ?? "?"}, about ${euros(r.amount_cents ?? 0, lang)}`;
  });
  const n = a.counts?.candidates ?? page.total;
  const total = euros(a.totals?.candidate_cents ?? 0, lang);
  const say = fr
    ? `${n} visites terminées n'ont pas de facture, environ ${total} hors taxes. Les trois premières : ${top.join(" ; ")}. Vous approuvez chaque brouillon de facture sur l'écran d'accueil.`
    : `${n} finished visits have no invoice, about ${total} excluding VAT. Top three: ${top.join("; ")}. You approve each draft invoice on the home screen.`;
  return teamResult("billing", say, lang);
}

export async function dispatchStatus(sessionId: string | null, lang: Lang): Promise<TeamResult> {
  const s = store();
  const visible = (x: { session_id: string | null }) => x.session_id === null || x.session_id === sessionId;
  const handoffs = (await listHandoffs(s, DISPATCH_ID)).filter(visible);
  const ids = new Set(handoffs.map((h: Handoff) => h.id));
  const booked = (await s.range<CalendarRecord>(K.calendarList, 0, -1)).filter((c) => ids.has(c.created_from_handoff)).length;
  const t = loadTables();
  const doubles = findDoubleBookings(buildCalendar(t.planned, t.roster));
  const jobs = doubles.reduce((n, d) => n + d.planif_ids.length, 0);
  const first = doubles[0];
  const fr = lang === "fr";
  const say = fr
    ? `${booked} visite${booked === 1 ? "" : "s"} dans le calendrier. Le planning exporté a ${doubles.length} doubles réservations, ${jobs} interventions en tout.${first ? ` Par exemple ${first.technician_id} le ${first.date}, créneau ${first.slot}.` : ""}`
    : `${booked} booking${booked === 1 ? "" : "s"} in the calendar. The planning export has ${doubles.length} double bookings covering ${jobs} jobs.${first ? ` For example ${first.technician_id} on ${first.date}, ${first.slot} slot.` : ""}`;
  return teamResult("dispatch", say, lang);
}

export async function blockedParts(lang: Lang): Promise<TeamResult> {
  const t = loadTables();
  const s = summarize(t.planned, t);
  const fr = lang === "fr";
  const say = fr
    ? `${s.awaiting_count} interventions attendent une pièce. ${s.in_branch_stock_count} ont la pièce en stock dans l'agence, ${s.candidate_count} sont à vérifier, ${s.no_stock_count} sans stock trouvé. Le coordinateur pièces peut les traiter si vous l'embauchez.`
    : `${s.awaiting_count} jobs are waiting for a part. ${s.in_branch_stock_count} have the part in branch stock, ${s.candidate_count} need a check, ${s.no_stock_count} have no stock found. The Parts coordinator can work them if you hire it.`;
  return teamResult("parts", say, lang);
}

/** Hires the Parts coordinator for this session. Without an explicit yes it only asks. */
export async function hirePartsCoordinator(sessionId: string | null, confirmed: boolean, lang: Lang): Promise<TeamResult & { hired: boolean }> {
  const fr = lang === "fr";
  if (!confirmed) {
    return {
      ...teamResult("parts", fr ? "Voulez-vous embaucher le coordinateur pièces ? Dites oui pour confirmer." : "Do you want to hire the Parts coordinator? Say yes to confirm.", lang),
      hired: false,
    };
  }
  const s = store();
  const t = loadTables();
  const now = new Date().toISOString();
  const r = await hireParts(s, { tables: t, now, session_id: sessionId });
  await consumePending(s, t, now).catch(() => []);
  const say = r.created
    ? fr ? "C'est fait : le coordinateur pièces est embauché et passe les pièces bloquées à Dispatch." : "Done: the Parts coordinator is hired and hands the blocked parts to Dispatch."
    : fr ? "Le coordinateur pièces est déjà embauché." : "The Parts coordinator is already hired.";
  return { ...teamResult("parts", say, lang), hired: true };
}
