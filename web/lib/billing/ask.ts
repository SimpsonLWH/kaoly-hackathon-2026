// Billing chaser's answers to any billing request, computed from the invoices, visits and CRM exports.
// Unbilled work (the canonical older Paris set) and overdue invoices (already billed) stay separate categories.
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./parse";
import { dataDir, getBilling } from "./load";
import { MONTH_EN, MONTH_FR, eur, readFilters, segmentName, type Filters, type NicheAnswer } from "../speech/niche";

interface Client { name: string; segment: string; chain: string | null }

let clients: Map<string, Client> | null = null;
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function clientMap(): Map<string, Client> {
  if (clients) return clients;
  const dir = dataDir();
  const idf = parseCsv(readFileSync(path.join(dir, "crm/clients_idf_sellsy.csv"), "utf8"), ",");
  const lyon = parseCsv(readFileSync(path.join(dir, "crm/clients_lyon_ebp.csv"), "utf8"), ";");
  const m = new Map<string, Client>();
  const chains = new Set<string>();
  for (const r of idf) {
    const chain = (r.enseigne_groupe ?? "").trim() || null;
    if (chain) chains.add(chain);
    m.set(r.id_client, { name: r.raison_sociale, segment: plain(r.segment ?? ""), chain });
  }
  for (const r of lyon) {
    const name = r.Nom ?? "";
    const chain = [...chains].find((c) => name.startsWith(c)) ?? null;
    m.set(r.Code, { name, segment: plain(r["Catégorie"] ?? r.Categorie ?? ""), chain });
  }
  clients = m;
  return m;
}

const SEG_MATCH: Record<string, (c: Client) => boolean> = {
  chain: (c) => c.chain !== null && /restau|cafe|rapide|bao|resto/i.test(c.segment + (c.chain ?? "")),
  rapide: (c) => c.segment.includes("rapide"),
  hotel: (c) => c.segment.includes("hotel"),
  boulangerie: (c) => c.segment.includes("boulanger"),
  cafe: (c) => c.segment.includes("cafe"),
  traiteur: (c) => c.segment.includes("traiteur"),
  collective: (c) => c.segment.includes("collective") || c.segment === "restauration",
  superette: (c) => c.segment.includes("superette"),
  restaurant: (c) => c.segment.includes("restaurant"),
};

function keep(f: Filters, client: string, date: string | null, branch: string): boolean {
  if (f.branch && branch !== f.branch) return false;
  if (f.month && (!date || Number(date.slice(5, 7)) !== f.month)) return false;
  if (f.year && (!date || Number(date.slice(0, 4)) !== f.year)) return false;
  if (f.segment) {
    const c = clientMap().get(client);
    if (!c || !SEG_MATCH[f.segment]?.(c)) return false;
  }
  return true;
}

function scope(f: Filters, fr: boolean): string {
  const bits: string[] = [];
  if (f.branch) bits.push(f.branch === "lyon" ? "Lyon" : "Paris");
  if (f.segment) bits.push(segmentName(f.segment));
  if (f.month) bits.push(fr ? MONTH_FR[f.month] : MONTH_EN[f.month]);
  if (f.year) bits.push(String(f.year));
  return bits.length ? ` (${bits.join(", ")})` : "";
}

const name = (client: string) => clientMap().get(client)?.name ?? client;
const act = (id: string) => `/home#act=${encodeURIComponent(`approve:${id}`)}`;

const SRC_INV = [
  { file: "finance/factures_idf_sage.csv", key: "montant_ttc, date_echeance, date_reglement" },
  { file: "finance/factures_lyon_ebp.csv", key: "Total TTC, Echéance, Réglée le" },
];
const SRC_VIS = [
  { file: "interventions/interventions_idf.csv", key: "statut, debut_intervention" },
  { file: "interventions/interventions_lyon.csv", key: "Etat, Date interv" },
];
const SRC_CRM = [{ file: "crm/clients_idf_sellsy.csv", key: "segment, enseigne_groupe" }, { file: "crm/clients_lyon_ebp.csv", key: "Catégorie" }];

export function billingAnswer(question: string, fr: boolean): NicheAnswer {
  const f = readFilters(question);
  const { n, a } = getBilling();
  const q = question;

  // 1. One visit or invoice named: was it billed?
  const visitId = f.ids.find((x) => /^(INT-|LY\d)/.test(x));
  if (visitId) {
    const v = n.visits.find((x) => x.id === visitId);
    const inv = n.invoices.filter((i) => i.visit_ref === visitId);
    const cand = a.candidates.find((c) => c.visit_id === visitId);
    if (!v) return { text: fr ? `Je ne trouve pas la visite ${visitId} dans les exports d'interventions.` : `I find no visit ${visitId} in the visit exports.`, sources: SRC_VIS };
    const head = `${visitId} · ${name(v.client)} · ${v.date ?? "?"} · ${v.status}`;
    if (inv.length) {
      const rows = inv.map((i) => `- ${i.id}: ${eur(i.ht_cents)} excl. VAT, ${i.paid ? `paid ${i.paid}` : `unpaid, due ${i.due}`}`).join("\n");
      return { text: fr ? `Oui, facturée.\n\n${head}\n\n${rows}` : `Yes, it was billed.\n\n${head}\n\n${rows}`, sources: [...SRC_INV, ...SRC_VIS] };
    }
    if (cand) {
      return {
        text: fr
          ? `Non, aucune facture ne cite cette visite. Estimation : ${eur(cand.amount_cents)} HT. ${cand.why}\n\n${head}\n\n[Approuver le brouillon de facture](${act(cand.id)})`
          : `No. No invoice names this visit. Estimate: ${eur(cand.amount_cents)} excl. VAT. ${cand.why}\n\n${head}\n\n[Approve the draft invoice](${act(cand.id)})`,
        sources: [...SRC_INV, ...SRC_VIS],
      };
    }
    return {
      text: fr
        ? `Aucune facture ne cite cette visite par son numéro, mais elle n'est pas dans la liste vérifiée des visites non facturées (contrat, garantie ou facture groupée possible).\n\n${head}`
        : `No invoice names this visit by number, but it is not on the checked unbilled list (a contract, warranty or grouped invoice may cover it).\n\n${head}`,
      sources: [...SRC_INV, ...SRC_VIS],
    };
  }

  const wantsUnbilled = /\b(unbill|not (been )?(invoiced|billed)|weren'?t (invoiced|billed)|never (invoiced|billed)|no invoice|non factur|pas (été )?factur|jamais factur|sans facture)/i.test(q);
  const wantsOverdue = /\b(overd[ue]+|owe|doivent|unpaid|impay|en retard|late|chase|relanc|remind|recouvr|outstanding)/i.test(q) && !wantsUnbilled;

  // 2. Unbilled work, filtered.
  if (wantsUnbilled || !wantsOverdue) {
    let rows = a.candidates.filter((c) => keep(f, c.client, c.visit_date, c.branch));
    if (f.minEuros) rows = rows.filter((c) => c.amount_cents >= f.minEuros! * 100);
    const total = rows.reduce((s, c) => s + c.amount_cents, 0);
    const top = rows.slice(0, f.top ?? 5);
    const lyonNote = f.branch === "lyon"
      ? fr
        ? "Lyon n'est pas dans la liste vérifiée : beaucoup de factures de Lyon ne portent pas de numéro de bon, donc une visite sans facture n'est pas une preuve."
        : "Lyon is not in the checked list: many Lyon invoices carry no job number, so a visit with no matching invoice proves nothing."
      : "";
    if (!rows.length) {
      return { text: [fr ? `Aucune visite non facturée${scope(f, fr)} dans la liste vérifiée.` : `No unbilled visits${scope(f, fr)} in the checked list.`, lyonNote].filter(Boolean).join("\n\n"), sources: [...SRC_VIS, ...SRC_INV] };
    }
    const lines = top.map((c) => `| ${c.visit_id} | ${name(c.client)} | ${c.visit_date} | ${eur(c.amount_cents)} | [Approve draft](${act(c.id)}) |`);
    const text = [
      fr
        ? `**${rows.length} visites non facturées${scope(f, fr)} · ${eur(total)} HT**`
        : `**${rows.length} unbilled visits${scope(f, fr)} · ${eur(total)} excl. VAT**`,
      "",
      "| Visit | Customer | Date | Estimate | |",
      "| --- | --- | --- | --- | --- |",
      ...lines,
      "",
      fr
        ? "Méthode : visites terminées de Paris, plus de six semaines, hors contrat, sans facture qui cite le bon. Estimation au tarif 2026. Rien n'est envoyé au client."
        : "Method: finished Paris visits older than six weeks, outside any contract, with no invoice naming the job. Priced on the 2026 rate card. Nothing goes to the customer.",
      lyonNote,
      wantsOverdue ? "" : fr ? `Factures déjà émises et en retard : catégorie séparée (${eur(a.totals.overdue_ttc_cents)} TTC).` : `Overdue invoices already billed are a separate category (${eur(a.totals.overdue_ttc_cents)} incl. VAT).`,
    ].join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return { text, sources: [...SRC_VIS, ...SRC_INV, ...(f.segment ? SRC_CRM : []), { file: "documents/grille_tarifaire_2026.md", key: "Grille tarifaire 2026" }] };
  }

  // 3. Overdue invoices, filtered; "chase" points at the draft reminders in the approval queue.
  let rows = a.overdue.filter((o) => keep(f, o.client, o.due, o.branch));
  if (f.minEuros) rows = rows.filter((o) => o.ttc_cents >= f.minEuros! * 100);
  rows = [...rows].sort((x, y) => y.ttc_cents - x.ttc_cents);
  const total = rows.reduce((s, o) => s + o.ttc_cents, 0);
  const top = rows.slice(0, f.top ?? 5);
  // By customer when the words ask who owes.
  const byClient = /\b(who|which customers?|qui|quels clients)\b/i.test(q) || Boolean(f.segment);
  const groups = new Map<string, number>();
  for (const o of rows) groups.set(o.client, (groups.get(o.client) ?? 0) + o.ttc_cents);
  const topClients = [...groups.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5);
  const lines = top.map((o) => `| ${o.invoice_id} | ${name(o.client)} | ${o.days_overdue} days | ${eur(o.ttc_cents)} | ${f.act ? `[Approve reminder](${act(o.id)})` : `${o.reminders} reminder${o.reminders === 1 ? "" : "s"}`} |`);
  const text = [
    fr
      ? `**${rows.length} factures en retard${scope(f, fr)} · ${eur(total)} TTC**`
      : `**${rows.length} overdue invoices${scope(f, fr)} · ${eur(total)} incl. VAT**`,
    "",
    byClient && topClients.length ? (fr ? "Clients qui doivent le plus :" : "Customers who owe the most:") : "",
    byClient ? topClients.map(([c, cents]) => `- ${name(c)}: ${eur(cents)}`).join("\n") : "",
    byClient ? "" : "",
    `| Invoice | Customer | Late | Amount | ${f.act ? "Reminder" : "Chased"} |`,
    "| --- | --- | --- | --- | --- |",
    ...lines,
    "",
    f.act
      ? fr
        ? `J'ai préparé ${top.length} relances. Chacune attend votre accord dans la [file d'approbation](/approvals). Aucun e-mail ne part sans vous.`
        : `I drafted ${top.length} reminders. Each waits for your approval in the [approval queue](/approvals). No email goes out without you.`
      : fr
        ? "Ces montants sont déjà facturés. Le travail non facturé est une catégorie séparée."
        : "These amounts are already billed. Unbilled work is a separate category.",
  ].join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { text, sources: [...SRC_INV, ...(f.segment ? SRC_CRM : [])] };
}
