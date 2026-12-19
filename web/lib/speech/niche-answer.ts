// The one entry point every surface uses (employee ask box, composer, voice tool, email): route the words to a niche,
// answer from that employee's data, or hand off in one sentence with a link.
import { billingAnswer } from "../billing/ask";
import { dispatchAnswer } from "../dispatch/ask";
import { partsAnswer } from "../parts/ask";
import { store } from "../parts/runtime";
import { classify, handoff, isFrench, type Niche, type NicheAnswer } from "./niche";

export async function nicheAnswer(asked: Exclude<Niche, "ask" | "tom">, question: string, sid: string | null): Promise<NicheAnswer & { niche: Niche }> {
  const fr = isFrench(question);
  const to = classify(question);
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
