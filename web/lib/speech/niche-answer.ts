// The one entry point every surface uses (employee ask box, composer, voice tool, email): route the words to a niche,
// answer from that employee's data, or hand off in one sentence with a link.
import { billingAnswer } from "../billing/ask";
import { dispatchAnswer } from "../dispatch/ask";
import { partsAnswer } from "../parts/ask";
import { store } from "../parts/runtime";
import { chip, classify, eur, handoff, isFrench, isIntro, type Niche, type NicheAnswer } from "./niche";
import { getBillingAnalysis } from "../billing/load";
import { buildCalendar, findDoubleBookings } from "../dispatch/availability";
import { summarize } from "../parts/match";
import { loadTables } from "../parts/runtime";
import { waitingQuotes } from "../quotes/waiting";

/** Who the employee is, in two short sentences with one live number, then three example requests as chips. */
export function introAnswer(n: Exclude<Niche, "ask">, fr: boolean): NicheAnswer {
  const t = n === "dispatch" || n === "parts" ? loadTables() : null;
  let lead: string;
  let tries: string[];
  if (n === "dispatch") {
    const d = findDoubleBookings(buildCalendar(t!.planned, t!.roster));
    const jobs = d.reduce((x, y) => x + y.planif_ids.length, 0);
    lead = fr
      ? `Je réserve les techniciens pour les travaux acceptés et je repère les conflits. En ce moment, ${d.length} conflits touchent ${jobs} interventions.`
      : `I book technicians for accepted jobs and catch clashes. Right now ${d.length} clashes affect ${jobs} jobs.`;
    tries = fr ? ["Qui est libre jeudi matin à Lyon ?", "Montre les doubles réservations", "Quel technicien connaît les machines à glaçons ?"] : ["Who is free Thursday morning in Lyon?", "Show double bookings", "Which technician knows ice machines?"];
  } else if (n === "parts") {
    const s = summarize(t!.planned, t!);
    lead = fr
      ? `Je trouve les pièces qui bloquent des interventions et je vérifie le stock. En ce moment, ${s.awaiting_count} interventions attendent une pièce, et ${s.in_branch_stock_count} l'ont déjà en stock.`
      : `I find the parts that hold up jobs and check them against stock. Right now ${s.awaiting_count} jobs wait for a part, and ${s.in_branch_stock_count} have it in branch stock.`;
    tries = fr ? ["Quelles interventions attendent un compresseur ?", "Qu'est-ce qui est sous le seuil de réappro à Lyon ?", "Avons-nous un joint de porte ?"] : ["Which jobs are waiting for compressors?", "What's below reorder level in Lyon?", "Do we have a door seal for a Liebherr?"];
  } else if (n === "billing") {
    const a = getBillingAnalysis();
    lead = fr
      ? `Je trouve le travail jamais facturé et je relance les factures en retard. En ce moment, ${a.counts.overdue.toLocaleString("fr-FR")} factures sont en retard, pour ${eur(a.totals.overdue_ttc_cents)} TTC.`
      : `I find work that was never invoiced and chase late invoices. Right now ${a.counts.overdue.toLocaleString("en-GB")} invoices are overdue, worth ${eur(a.totals.overdue_ttc_cents)} incl. VAT.`;
    tries = fr ? ["Quel est le total en retard ?", "Combien nous doivent les hôtels ?", "Relance les 5 plus grosses factures en retard"] : ["What's our overdue total?", "How much do restaurant chains owe us?", "Chase the 5 biggest overdue invoices"];
  } else {
    const w = waitingQuotes();
    lead = fr
      ? `Je prépare les devis de réparation à partir de la demande du client. En ce moment, ${w.count} devis sont rédigés mais jamais envoyés.`
      : `I turn repair requests into quotes you approve. Right now ${w.count} quotes are drafted and never sent.`;
    tries = fr ? ["Notre congélateur ne refroidit plus", "Montre les devis jamais envoyés", "Où en est mon devis ?"] : ["Our freezer stopped cooling", "Show the quotes never sent", "What's the status of my quote?"];
  }
  return { text: `${lead}\n\n${fr ? "Essayez" : "Try"}: ${tries.map((x) => chip(n, x)).join(" · ")}`, sources: [] };
}

export async function nicheAnswer(asked: Exclude<Niche, "ask" | "tom">, question: string, sid: string | null): Promise<NicheAnswer & { niche: Niche }> {
  const fr = isFrench(question);
  const to = classify(question);
  // A greeting, "help" or "what do you do": the employee introduces itself, never a hand-off.
  if (isIntro(question) || (to === "ask" && question.trim().split(/\s+/).length <= 3)) return { ...introAnswer(asked, fr), niche: asked };
  if (to !== asked && to !== "ask") return { text: handoff(asked, to, fr), sources: [], handoff: to, niche: to };
  // No niche word at all: a company question, not this employee's job.
  if (to === "ask") {
    return { text: handoff(asked, "ask", fr), sources: [], handoff: "ask", niche: "ask" };
  }
  const r = asked === "billing" ? billingAnswer(question, fr) : asked === "dispatch" ? await dispatchAnswer(question, fr, store(), sid) : partsAnswer(question, fr);
  return { ...r, niche: asked };
}

/** The answer with its sources listed under it, as markdown. */
export function withSources(a: NicheAnswer): string {
  if (!a.sources.length) return a.text;
  const seen = new Set<string>();
  const list = a.sources.map((s) => LABEL[s.file] ?? "Company records").filter((l) => !seen.has(l) && seen.add(l)).map((l) => `- ${l}`);
  return `${a.text}\n\n**Sources**\n\n${list.join("\n")}`;
}

const LABEL: Record<string, string> = {
  "finance/factures_idf_sage.csv": "Paris invoices (Sage export)",
  "finance/factures_lyon_ebp.csv": "Lyon invoices (EBP export)",
  "interventions/interventions_idf.csv": "Paris visit reports",
  "interventions/interventions_lyon.csv": "Lyon visit reports",
  "interventions/interventions_planifiees.csv": "Planned jobs, 1 to 5 December",
  "crm/clients_idf_sellsy.csv": "Paris customer list (Sellsy)",
  "crm/clients_lyon_ebp.csv": "Lyon customer list (EBP)",
  "documents/grille_tarifaire_2026.md": "2026 rate card",
  "rh/planning_techniciens.csv": "Technician roster",
  "rh/salaries.csv": "Staff list (site and job only)",
  "parc/parc_equipements.csv": "Equipment register",
  "stock/catalogue_pieces.csv": "Parts catalogue",
  "stock/stock_magasins.csv": "Warehouse stock",
  "stock/stock_vehicules.csv": "Van stock",
};
