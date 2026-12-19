// The AI team behind the voice call and the typed "Type to the team" box.
// One keyword router (the same rules as the home composer in ui/src/backend/live-threads.ts) picks the AI employee,
// and each answer below is written by code from that employee's real data. The voice model only rephrases "say".
import { askWiki } from "../wiki/ask";
import { introAnswer, nicheAnswer } from "./niche-answer";
import { classify, isIntro } from "./niche";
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
import { bottlenecks } from "../askhire/service";
import { hireShared } from "../askhire/server";
import type { ChoiceKey } from "../hire/evidence";
import type { CalendarRecord, Handoff } from "../contract";
import type { Lang } from "./reply";
import { dateShown, eurosShown, eurosSpoken, firstSentences, roundCount, type Card } from "./card";

export type Who = "tom" | "billing" | "dispatch" | "parts" | "bottleneck" | "ask";
/** Who can speak a reply: the four AI employees plus the roles hired from a bottleneck. */
export type Member = "tom" | "billing" | "dispatch" | "parts" | "warranty" | "renewals";

export const TEAM: Record<Member, { id: string; name: string; role: { en: string; fr: string } }> = {
  tom: { id: "emp_tom_01", name: "Tom", role: { en: "Repair quotes", fr: "Devis de réparation" } },
  billing: { id: "emp_billing_01", name: "Billing chaser", role: { en: "Invoices", fr: "Factures" } },
  dispatch: { id: "emp_dispatch_01", name: "Dispatch", role: { en: "Scheduling", fr: "Planning" } },
  parts: { id: "emp_parts_01", name: "Parts coordinator", role: { en: "Parts", fr: "Pièces" } },
  warranty: { id: "emp_warranty_01", name: "Warranty claims assistant", role: { en: "Warranty claims", fr: "Garanties constructeur" } },
  renewals: { id: "emp_renewals_01", name: "Renewals assistant", role: { en: "Contract renewals", fr: "Renouvellements" } },
};

/** Bottleneck questions ("what's slowing us down?"). Same words as BOTTLENECK_RE in ui/src/backend/live-threads.ts. */
export const BOTTLENECK_RE = /\b(slow(ing)? us down|bottlenecks?|choke ?points?|losing money|lose money|who should we hire|hire (next|someone)|what('?s| is) stuck|(biggest|main|top) (problems?|issues?))\b/i;

// Same order and words as RULES in ui/src/backend/live-threads.ts. Keep the two lists equal.
const RULES: [Who, RegExp][] = [
  // Bottleneck and hiring questions first: they name no single employee's domain.
  ["bottleneck", BOTTLENECK_RE],
  // A clear repair request starts a quote, even when phrased as a question.
  ["tom", /\b(broke|broken|died|dead\b|torn\b|ripped\b|damaged\b|worn out\b|(?:seal|gasket|joint|door|porte|fridge|frigo|freezer|cong[ée]lateur|cold room|chambre froide|cooler|vitrine|saladette|machine|unit|compressor|compresseur|fan|ventilateur|motor|moteur|thermostat|pump|pompe|handle|poign[ée]e|hinge|charni[èe]re|latch|loquet|relay|relais|sensor|sonde|power|cooling)(?:(?:\s+is|'s)|s\s+are)\s+gone\b|(est|sont) mort[es]?\b|cass[ée]e?s?|d[ée]chir[ée]e?s?|ab[îi]m[ée]e?s?|foutu[es]?\b|hors service\b|hs\b|not working|stopped working|not cooling|ne marche|ne fonctionne|en panne|repair (a|an|my|our|the)\b|r[ée]parer (un|une|le|la|mon|ma|notre)|(makes|making|produces) no ice|no (more )?ice\b|plus de gla[çc]|leak(s|ing)?\b|fuit\b|fuite|loud noise|making (a )?noise|bruit|not cold|isn'?t cold|not cooling|ne refroidit|plus de froid|won'?t (start|turn on|close)|need a new (fridge|freezer|saladette|vitrine|ice machine|cold room)|besoin d'une? nouv)/i],
  ["billing", /\b(invo?i?c|invoce|factur|billing|bill\b|billed|unbill|unpaid|impay|overd[ue]+|en retard|relance|reminder|payment|paiement|cash|owe|doivent|chase)/i],
  [
    "dispatch",
    /\b(sch?edul|planning|planif|tech?n?ician|technicien|slot|cr[ée]neau|booking|book\b|r[ée]serv|rendez-vous|calendar|calendrier|dispatch|agenda|double.?book|who is free|qui est libre|move job|d[ée]placer)/i,
  ],
  ["parts", /\b(parts?\b|pi[èe]ces?\b|stock|blocked|bloqu|en attente|warehouse|entrep[oô]t|magasin|spare|reorder|r[ée]appro|seuil|compressors?|door seal|joint de porte)/i],
  // Any other question goes to Ask the company, before Tom's keywords ("how many quotes…?" is not a repair).
  ["ask", /^(?!\s*(?:can|could|would|will) you\b|\s*please\b|\s*(?:pouvez|pourriez|peux|pourrais)[- ])(?:\s*(?:why|how|what|which|who|when|where|do|does|did|is|are|was|were|can|could|should|have|has|pourquoi|comment|combien|quel|quelle|quels|quelles|qui|quand|o[uù]|est-ce|avons-nous|a-t-on|y a-t-il)\b|.*\?\s*$)/i],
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
  for (const [who, rule] of RULES) if (who !== "ask" && who !== "bottleneck" && rule.test(text)) return who;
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
  /** Details for the screen. The voice never reads them. */
  card: Card | null;
}

const DEMO = "Nothing is sent to a technician and nothing is charged.";

export function teamResult(employee: Member, say: string, lang: Lang, ok = true, card: Card | null = null): TeamResult {
  return { ok, say, employee, employee_name: TEAM[employee].name, employee_role: TEAM[employee].role[lang], demo_notice: DEMO, card };
}

const BRANCH: Record<string, Record<Lang, string>> = { paris: { en: "Paris", fr: "Paris" }, lyon: { en: "Lyon", fr: "Lyon" } };
const branchName = (b: string | undefined, lang: Lang) => (b && BRANCH[b]?.[lang]) || (lang === "fr" ? "Agence" : "Branch");

/** A company-brain answer, cleaned for speech: citation markers and markdown removed. */
export async function askCompany(question: string, lang: Lang): Promise<TeamResult> {
  const q = sanitize(question, 500).trim();
  const who = answererFor(q);
  if (!q) return teamResult(who, lang === "fr" ? "Quelle est votre question ?" : "What is your question?", lang, false);
  // Billing, scheduling and parts questions: answered by that employee from its data, numbers computed by code.
  const niche = classify(q);
  if (isIntro(q)) {
    const r = introAnswer(who as "tom" | "billing" | "dispatch" | "parts", lang === "fr");
    const first = r.text.split("\n")[0].replace(/\[|\]\([^)]*\)/g, "");
    return teamResult(who, first, lang, true, { title: TEAM[who].name, rows: [], note: r.text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") });
  }
  if (niche === "billing" || niche === "dispatch" || niche === "parts") {
    const r = await nicheAnswer(niche, q, null);
    const lines = r.text.split("\n").map((x) => x.replace(/[*_`#>|]/g, "").trim()).filter(Boolean);
    const card: Card = { title: lines[0] ?? TEAM[niche].name, rows: [], note: lines.slice(1, 8).join(" · ").slice(0, 900) };
    const say = `${lines[0] ?? ""}. ${lang === "fr" ? "Les détails sont à l'écran." : "The details are on your screen."}`;
    return teamResult(niche, say, lang, true, card);
  }
  const r = await askWiki(q, who === "tom" ? {} : { employee: TEAM[who].id });
  const full = String(r.answer ?? "")
    .replace(/\s?\[[a-z0-9-]+#[^\]]*\]/g, "")
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 900);
  if (!full) return teamResult(who, lang === "fr" ? "Je n'ai pas trouvé de réponse." : "I found no answer.", lang, false);
  const fr = lang === "fr";
  const seen = new Set<string>();
  const rows = (r.citations ?? [])
    .filter((c) => !seen.has(c.slug) && seen.add(c.slug))
    .slice(0, 3)
    .map((c) => ({ label: c.title, target: "wiki" as const }));
  const card: Card = {
    title: fr ? "Réponse de la mémoire de l'entreprise" : "From the company brain",
    rows,
    note: full,
    action: { label: fr ? "Ouvrir le wiki" : "Open the wiki", target: "wiki" },
  };
  // Speech: the first sentence of the answer, then a pointer to the screen.
  // The first line only: a list after "…:" stays on the card.
  const lead = String(r.answer ?? "")
    .replace(/\s?\[[a-z0-9-]+#[^\]]*\]/g, "")
    .replace(/[*_`#>]/g, "")
    .split(/\n|\s-\s/)
    .map((x) => x.trim())
    .find(Boolean) ?? full;
  const first = firstSentences(lead, 1).replace(/\s*:\s*$/, ".");
  const say = `${first} ${fr ? "Les détails sont à l'écran." : "The details are on your screen."}`;
  return teamResult(who, say, lang, true, card);
}

export async function unbilledVisits(sessionId: string | null, lang: Lang): Promise<TeamResult> {
  const a = getBillingAnalysis();
  const page = await listItems(getBillingStore(), a, { limit: 3, session_id: sessionId });
  const fr = lang === "fr";
  const rows = page.items.map(({ row }) => {
    const r = row as { branch?: string; visit_date?: string; amount_cents?: number };
    return {
      label: fr ? `Client ${branchName(r.branch, lang)}` : `${branchName(r.branch, lang)} customer`,
      date: dateShown(r.visit_date, lang),
      amount: eurosShown(r.amount_cents ?? 0, lang),
    };
  });
  const n = a.counts?.candidates ?? page.total;
  const cents = a.totals?.candidate_cents ?? 0;
  const say = fr
    ? `Environ ${roundCount(n, lang)} visites n'ont jamais été facturées, pour environ ${eurosSpoken(cents, lang)}. Les trois plus grosses sont à l'écran, je les ouvre ?`
    : `About ${roundCount(n, lang)} visits were never invoiced, worth roughly ${eurosSpoken(cents, lang)}. The top three are on your screen, want me to open them?`;
  const card: Card = {
    title: fr ? `${n.toLocaleString("fr-FR")} visites non facturées · ${eurosShown(cents, lang)} HT` : `${n.toLocaleString("en-GB")} unbilled visits · ${eurosShown(cents, lang)} excl. VAT`,
    rows,
    note: fr ? "Vous approuvez chaque brouillon de facture." : "You approve each draft invoice.",
    action: { label: fr ? "Ouvrir les approbations" : "Open approvals", target: "approvals" },
  };
  return teamResult("billing", say, lang, true, card);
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
  const fr = lang === "fr";
  const say = doubles.length
    ? fr
      ? `Le planning a ${roundCount(doubles.length, lang)} doubles réservations, ${roundCount(jobs, lang)} interventions concernées. Les premières sont à l'écran, j'ouvre le planning ?`
      : `The schedule has ${roundCount(doubles.length, lang)} double bookings, affecting ${roundCount(jobs, lang)} jobs. The first ones are on your screen, want me to open the schedule?`
    : fr
      ? `Aucune double réservation, ${booked} visite${booked === 1 ? "" : "s"} au calendrier. Autre chose ?`
      : `No double bookings, and ${booked} booking${booked === 1 ? "" : "s"} in the calendar. Anything else?`;
  const card: Card = {
    title: fr ? `${doubles.length} doubles réservations · ${jobs} interventions` : `${doubles.length} double bookings · ${jobs} jobs`,
    rows: doubles.slice(0, 3).map((d) => ({
      label: fr ? `Technicien ${d.technician_id} · ${d.slot}` : `Technician ${d.technician_id} · ${d.slot}`,
      date: dateShown(d.date, lang),
      amount: fr ? `${d.planif_ids.length} interventions` : `${d.planif_ids.length} jobs`,
    })),
    note: fr ? `${booked} visite${booked === 1 ? "" : "s"} réservée${booked === 1 ? "" : "s"} au calendrier.` : `${booked} booking${booked === 1 ? "" : "s"} in the calendar.`,
    action: { label: fr ? "Ouvrir le planning" : "Open Dispatch", target: "dispatch" },
  };
  return teamResult("dispatch", say, lang, true, card);
}

export async function blockedParts(lang: Lang): Promise<TeamResult> {
  const t = loadTables();
  const s = summarize(t.planned, t);
  const fr = lang === "fr";
  const say = fr
    ? `${roundCount(s.awaiting_count, lang)} interventions attendent une pièce, ${roundCount(s.in_branch_stock_count, lang)} l'ont déjà en stock. Le détail est à l'écran, j'embauche le coordinateur pièces ?`
    : `${roundCount(s.awaiting_count, lang)} jobs are waiting for a part, and ${roundCount(s.in_branch_stock_count, lang)} already have it in branch stock. The breakdown is on your screen, want me to hire the Parts coordinator?`;
  const jobsWord = (n: number) => (fr ? `${n} intervention${n === 1 ? "" : "s"}` : `${n} job${n === 1 ? "" : "s"}`);
  const card: Card = {
    title: fr ? `${s.awaiting_count} interventions en attente de pièce` : `${s.awaiting_count} jobs waiting for a part`,
    rows: [
      { label: fr ? "Pièce en stock dans l'agence" : "Part in branch stock", amount: jobsWord(s.in_branch_stock_count) },
      { label: fr ? "Stock à vérifier" : "Stock needs a check", amount: jobsWord(s.candidate_count) },
      { label: fr ? "Aucun stock trouvé" : "No stock found", amount: jobsWord(s.no_stock_count) },
    ],
    action: { label: fr ? "Ouvrir Pièces" : "Open Parts", target: "parts" },
  };
  return teamResult("parts", say, lang, true, card);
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
    ? fr ? "C'est fait, le coordinateur pièces est embauché et passe les pièces bloquées à Dispatch. Je vous montre son fil ?" : "Done, the Parts coordinator is hired and hands the blocked parts to Dispatch. Want to see its thread?"
    : fr ? "Le coordinateur pièces est déjà embauché. Je vous montre son fil ?" : "The Parts coordinator is already hired. Want to see its thread?";
  const card: Card = {
    title: fr ? "Coordinateur pièces embauché" : "Parts coordinator hired",
    rows: [],
    action: { label: fr ? "Ouvrir son fil" : "Open its thread", target: "parts" },
  };
  return { ...teamResult("parts", say, lang, true, card), hired: true };
}

const ROLE_FR: Record<ChoiceKey, string> = { parts: "coordinateur pièces", warranty: "assistant garanties", renewals: "assistant renouvellements" };
const MEMBER: Record<ChoiceKey, Member> = { parts: "parts", warranty: "warranty", renewals: "renewals" };

function spoken(x: { key: ChoiceKey; number: string }, lang: Lang): string {
  const fr = lang === "fr";
  const n = x.number.replace(/€([\d.]+)M/, (_m, v: string) => (fr ? `${v.replace(".", ",")} millions d'euros` : `${v} million euros`));
  if (x.key === "parts") return fr ? `${n.replace("jobs", "interventions")} bloquées sur une pièce` : `${n} stuck on parts`;
  if (x.key === "warranty") return fr ? `${n} de garanties jamais réclamées` : `${n} of warranty credit never claimed`;
  return fr ? `${n.replace("contracts", "contrats")} qui se terminent bientôt` : `${n} ending soon`;
}

/** The three choke points found in the data, number first, and whether each role is already on the team. */
export async function findBottlenecks(lang: Lang): Promise<TeamResult & { bottlenecks: Awaited<ReturnType<typeof bottlenecks>> }> {
  const b = await bottlenecks(store());
  const fr = lang === "fr";
  const open = b.filter((x) => !x.hired);
  const lead = b.map((x) => spoken(x, lang)).join(", ");
  const say = fr
    ? `Trois points bloquent : ${lead}. ${open.length ? `Dites par exemple « embauche l'${ROLE_FR[open[0].key]} ».` : "Les trois rôles sont déjà dans l'équipe."}`
    : `Three things slow us down: ${lead}. ${open.length ? `Say "hire the ${open[0].role.toLowerCase()}" to add one.` : "All three roles are already on the team."}`;
  const card: Card = {
    title: fr ? "Ce qui nous ralentit" : "What is slowing us down",
    rows: b.map((x) => ({ label: x.hired ? `${x.role} · ${fr ? "déjà dans l'équipe" : "already on the team"}` : x.role, amount: x.number })),
    note: b.map((x) => `${x.number}: ${x.line}`).join(" "),
  };
  return { ...teamResult("tom", say, lang, true, card), bottlenecks: b };
}

/** Hire for one bottleneck on the shared team. Without an explicit yes it only asks. */
export async function hireForBottleneckTurn(key: ChoiceKey, confirmed: boolean, lang: Lang): Promise<TeamResult & { hired: boolean }> {
  const fr = lang === "fr";
  const who = MEMBER[key];
  const name = fr ? ROLE_FR[key] : TEAM[who].name;
  const current = (await bottlenecks(store())).find((x) => x.key === key)!;
  if (current.hired && current.doc_id) {
    return { ...teamResult(who, fr ? `L'${name} est déjà dans l'équipe. Son premier document est à l'écran.` : `The ${name} is already on the team. Its first document is on your screen.`, lang), hired: false };
  }
  if (!confirmed) {
    return {
      ...teamResult(who, fr ? `${spoken(current, lang)}. Voulez-vous embaucher l'${name} ? Dites oui pour confirmer.` : `${spoken(current, lang)}. Hire the ${name}? Say yes to confirm.`, lang),
      hired: false,
    };
  }
  const r = await hireShared(key);
  const say = r.already_on_team
    ? fr ? `L'${name} est déjà dans l'équipe. Son premier document est prêt à relire, rien n'est envoyé.` : `The ${name} is already on the team. Its first document is ready to review, and nothing is sent.`
    : fr ? `C'est fait, l'${name} est embauché et a écrit son premier document. Rien n'est envoyé.` : `Done, the ${name} is hired and wrote its first document: ${r.doc.title}. Nothing is sent.`;
  const card: Card = {
    title: r.doc.title,
    rows: [],
    note: `${r.doc.summary} ${r.doc.on_approve}`,
    action: { label: fr ? "Relire le plan" : "Review the plan", target: "approvals" },
  };
  return { ...teamResult(who, say, lang, true, card), hired: !r.already_on_team };
}
