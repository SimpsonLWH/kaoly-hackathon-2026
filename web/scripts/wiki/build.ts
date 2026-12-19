/**
 * Builds the company wiki index from every source in data/.
 * Run from repo root: npx -y tsx web/scripts/wiki/build.ts
 * Output: web/data/wiki/index.json
 */
import fs from "node:fs";
import path from "node:path";
import type { SourceRef } from "../../lib/contract";
import type { WikiContradiction, WikiFact, WikiIndex, WikiPage, WikiPageType } from "../../lib/wiki/types";
import { daysBetween, eur, median, parseCsv, pct, toCents, toIsoDate, toMinutes, toNum } from "../../lib/wiki/parse";
import { loadRaw } from "../../lib/evidence/raw";
import { findUnbilledCandidates } from "../../lib/evidence/facts";

// ---------- setup ----------
function findRoot(): string {
  let d = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(d, "data", "SCHEMA.json"))) return d;
    d = path.dirname(d);
  }
  throw new Error("Run from inside the repo (data/SCHEMA.json not found)");
}
const ROOT = findRoot();
const DATA = path.join(ROOT, "data");
const OUT = path.join(ROOT, "web", "data", "wiki", "index.json");
const EXPORT_DATE = "2026-12-01";
const CUTOFF_6W = "2026-10-20"; // six weeks before export: contract terms say older uninvoiced reports are never invoiced
const APP_DATE = "2025-06-02";
const eurExact = (cents: number) => `€${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const TOM = "emp_tom_01";
const BILL = "emp_billing_01";
const DISP = "emp_dispatch_01";
const PARTS = "emp_parts_01";

const read = (f: string) => fs.readFileSync(path.join(DATA, f), "utf8");
const csv = (f: string, d = ",") => parseCsv(read(f), d);
const jsonl = (f: string) =>
  read(f)
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);

const ref = (file: string, key: string, note?: string): SourceRef => (note ? { file, key, note } : { file, key });
const lineCache = new Map<string, string[]>();
/** SourceRef pointing to the first line of a markdown file that contains `needle`. */
function docRef(file: string, needle: string, note?: string): SourceRef {
  if (!lineCache.has(file)) lineCache.set(file, read(file).split("\n"));
  const lines = lineCache.get(file)!;
  const i = lines.findIndex((l) => l.includes(needle));
  if (i < 0) throw new Error(`docRef: "${needle}" not found in ${file}`);
  return ref(file, `line:${i + 1}`, note);
}

const pages = new Map<string, WikiPage>();
function page(p: Omit<WikiPage, "facts" | "related" | "tags" | "employees"> & Partial<WikiPage>): WikiPage {
  const full: WikiPage = { facts: [], related: [], tags: [], employees: [], ...p };
  pages.set(full.slug, full);
  return full;
}
let factSeq = 0;
function fact(p: WikiPage, text: string, sources: SourceRef[], value?: number | string, unit?: WikiFact["unit"]): WikiFact {
  if (!sources.length) throw new Error(`fact without source: ${text}`);
  const f: WikiFact = { id: `${p.slug}#${++factSeq}`, text, sources };
  if (value !== undefined) f.value = value;
  if (unit) f.unit = unit;
  p.facts.push(f);
  return f;
}
const count = <T>(xs: T[], fn: (x: T) => string) => {
  const m = new Map<string, number>();
  for (const x of xs) m.set(fn(x), (m.get(fn(x)) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const dist = (xs: Record<string, string>[], col: string, top = 8) => {
  const c = count(xs, (r) => r[col] || "(blank)");
  return c
    .slice(0, top)
    .map(([k, n]) => `${k} ${n} (${pct(n, xs.length)})`)
    .join(", ");
};
const sample = <T>(xs: T[], n = 5) => xs.slice(0, n);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ---------- load ----------
console.log("loading data...");
const schema = JSON.parse(read("SCHEMA.json")) as {
  files: { path: string; rows: number; delimiter: string | null; utf8_bom?: boolean; description: string; columns_fr_to_en: Record<string, string> }[];
  _meta: { important_quirks: string[] };
};
const F = {
  devis: "commerce/devis.csv",
  contrats: "contrats/contrats_maintenance.csv",
  cliIdf: "crm/clients_idf_sellsy.csv",
  cliLyon: "crm/clients_lyon_ebp.csv",
  facIdf: "finance/factures_idf_sage.csv",
  facLyon: "finance/factures_lyon_ebp.csv",
  intIdf: "interventions/interventions_idf.csv",
  intLyon: "interventions/interventions_lyon.csv",
  plan: "interventions/interventions_planifiees.csv",
  pieces: "interventions/pieces_utilisees.csv",
  mails: "messagerie/courriels.jsonl",
  teams: "messagerie/teams.jsonl",
  parc: "parc/parc_equipements.csv",
  roster: "rh/planning_techniciens.csv",
  staff: "rh/salaries.csv",
  catalogue: "stock/catalogue_pieces.csv",
  garanties: "stock/garanties_constructeur.csv",
  magasins: "stock/stock_magasins.csv",
  vans: "stock/stock_vehicules.csv",
  calls: "telephonie/appels_aircall.csv",
};
const devis = csv(F.devis);
const contrats = csv(F.contrats);
const cliIdf = csv(F.cliIdf);
const cliLyon = csv(F.cliLyon, ";");
const facIdf = csv(F.facIdf);
const facLyon = csv(F.facLyon, ";");
const intIdf = csv(F.intIdf);
const intLyon = csv(F.intLyon, ";");
const plan = csv(F.plan);
const pieces = csv(F.pieces);
const parc = csv(F.parc);
const roster = csv(F.roster);
const staff = csv(F.staff);
const catalogue = csv(F.catalogue);
const garanties = csv(F.garanties);
const magasins = csv(F.magasins);
const vans = csv(F.vans);
const calls = csv(F.calls);
const mails = jsonl(F.mails);
const teams = jsonl(F.teams);
const tables: Record<string, Record<string, unknown>[]> = {
  [F.devis]: devis, [F.contrats]: contrats, [F.cliIdf]: cliIdf, [F.cliLyon]: cliLyon, [F.facIdf]: facIdf,
  [F.facLyon]: facLyon, [F.intIdf]: intIdf, [F.intLyon]: intLyon, [F.plan]: plan, [F.pieces]: pieces,
  [F.mails]: mails, [F.teams]: teams, [F.parc]: parc, [F.roster]: roster, [F.staff]: staff,
  [F.catalogue]: catalogue, [F.garanties]: garanties, [F.magasins]: magasins, [F.vans]: vans, [F.calls]: calls,
};

const catByRef = new Map(catalogue.map((r) => [r.ref, r]));
const activeStaff = staff.filter((s) => !s.date_sortie);
const isTech = (s: Record<string, string>) => s.service === "Technique";
const SITE: Record<string, "paris" | "lyon"> = { Gennevilliers: "paris", Vénissieux: "lyon" };

// ---------- source pages (one per raw table) ----------
interface SourceOpts {
  slug: string;
  title: string;
  keyCol?: string;
  dateCols?: string[];
  distCols?: string[];
  quirks?: string[];
  employees: string[];
  tags: string[];
}
const SRC: SourceOpts[] = [
  { slug: "source-quotes", title: "Quotes export (Sellsy, devis.csv)", keyCol: "devis_id", dateCols: ["date_demande"], distCols: ["statut", "agence", "origine", "objet"], employees: [TOM], tags: ["quotes", "devis", "sales"] },
  { slug: "source-contracts", title: "Maintenance contracts export", keyCol: "contrat_id", dateCols: ["date_debut"], distCols: ["statut", "formule", "reconduction"], employees: [BILL, TOM], tags: ["contracts", "renewal"] },
  { slug: "source-crm-paris", title: "Paris CRM export (Sellsy)", keyCol: "id_client", dateCols: ["date_creation"], distCols: ["segment", "statut"], quirks: ["Contains contact names, phone numbers and email addresses: the wiki never copies them."], employees: [TOM, BILL], tags: ["customers", "crm", "paris"] },
  { slug: "source-crm-lyon", title: "Lyon CRM export (EBP)", keyCol: "Code", dateCols: ["Date création"], distCols: ["Catégorie", "Actif"], quirks: ["Semicolon delimiter and UTF-8 BOM.", "French decimals in 'Encours autorisé' (for example '10 000,00').", "SIRET often contains spaces; strip them before joins.", "Dates in dd/mm/yy."], employees: [TOM, BILL], tags: ["customers", "crm", "lyon"] },
  { slug: "source-invoices-paris", title: "Paris invoices export (Sage 100)", keyCol: "numero", dateCols: ["date_facture"], distCols: ["nature", "nb_relances"], employees: [BILL], tags: ["invoices", "billing", "paris"] },
  { slug: "source-invoices-lyon", title: "Lyon invoices export (EBP)", keyCol: "N° pièce", dateCols: ["Date"], distCols: ["Nature", "Relances"], quirks: ["Semicolon delimiter and UTF-8 BOM.", "French decimals ('1 140,00').", "Mixed dd/mm/yy and dd/mm/yyyy dates in 'Echéance' and 'Réglée le'.", "'Réf. bon' links to the Lyon paper job sheet number (LYyy-nnnn)."], employees: [BILL], tags: ["invoices", "billing", "lyon"] },
  { slug: "source-visits-paris", title: "Paris field visits export", keyCol: "intervention_id", dateCols: ["date_demande"], distCols: ["type", "statut", "resultat", "rapport", "priorite"], quirks: ["'rapport' = papier before the field app (2 June 2025), app after."], employees: [DISP, BILL, PARTS], tags: ["visits", "interventions", "paris"] },
  { slug: "source-visits-lyon", title: "Lyon field visits export (re-keyed paper job sheets)", keyCol: "N° bon", dateCols: ["Date demande"], distCols: ["Type", "Etat", "Résultat", "Canal", "Prio"], quirks: ["Semicolon delimiter and UTF-8 BOM.", "Technicians identified by 3-letter initials, which are not unique.", "'Durée' mixes '1h16' and plain minutes ('58').", "'Matériel' is an EQ- id or free text ('la CF neg salle').", "'Date interv' mixes dd/mm/yy and dd/mm/yyyy.", "'Saisi le' shows the re-keying date, often days after the visit."], employees: [DISP, BILL, PARTS], tags: ["visits", "interventions", "lyon"] },
  { slug: "source-planned-visits", title: "Planned visits 1-5 Dec 2026", keyCol: "planif_id", dateCols: ["date_prevue"], distCols: ["statut", "agence", "type", "priorite", "creneau_prevu"], employees: [DISP, PARTS], tags: ["planning", "schedule", "dispatch"] },
  { slug: "source-parts-used", title: "Parts used per visit", keyCol: "intervention_id", distCols: ["origine"], employees: [PARTS, BILL], tags: ["parts", "stock"] },
  { slug: "source-emails", title: "Shared inbox emails (courriels.jsonl)", keyCol: "id", dateCols: ["date"], distCols: ["boite"], quirks: ["Attachments are filename stubs only; no binary files exist.", "Bodies contain customer names, phone numbers and addresses: the wiki only reports counts and cites message ids."], employees: [TOM, BILL], tags: ["email", "inbox"] },
  { slug: "source-teams", title: "Internal Teams messages", keyCol: "id", dateCols: ["date"], distCols: ["canal"], employees: [DISP, PARTS], tags: ["teams", "chat"] },
  { slug: "source-installed-base", title: "Installed base (parc_equipements.csv)", keyCol: "equipement_id", dateCols: ["date_mise_en_service"], distCols: ["agence", "fluide", "vendu_par_brevane", "marque"], quirks: ["'charge_kg' is blank for a large share of Lyon equipment."], employees: [PARTS, DISP, TOM], tags: ["equipment", "installed base", "refrigerant"] },
  { slug: "source-roster", title: "Technician daily roster", keyCol: "matricule", dateCols: ["date"], distCols: ["statut", "astreinte"], employees: [DISP], tags: ["roster", "technicians", "planning"] },
  { slug: "source-staff", title: "HR staff export (salaries.csv)", keyCol: "matricule", dateCols: ["date_entree"], distCols: ["site", "service", "contrat"], quirks: ["Contains names and work emails: the wiki refers to staff by matricule and role only.", "Initials are not unique (several technicians share initials)."], employees: [DISP], tags: ["staff", "hr", "technicians"] },
  { slug: "source-parts-catalogue", title: "Parts catalogue (price list)", keyCol: "ref", distCols: ["famille", "marque"], employees: [TOM, PARTS], tags: ["price list", "parts", "catalogue"] },
  { slug: "source-warranty-claims", title: "Manufacturer warranty claims", keyCol: "demande_id", dateCols: ["date_demande"], distCols: ["statut", "fabricant"], employees: [PARTS], tags: ["warranty", "parts"] },
  { slug: "source-warehouse-stock", title: "Warehouse stock (Paris and Lyon)", keyCol: "ref", employees: [PARTS], tags: ["stock", "warehouse"] },
  { slug: "source-van-stock", title: "Van stock vs 2019 kit (Nov 2026)", keyCol: "technicien", employees: [PARTS, DISP], tags: ["stock", "van", "kit"] },
  { slug: "source-calls", title: "Aircall inbound call log", keyCol: "date_heure", dateCols: ["date_heure"], distCols: ["file", "decroche", "motif"], quirks: ["Contains caller phone numbers: the wiki never copies them."], employees: [DISP, TOM], tags: ["calls", "phone", "customer service"] },
];
const srcSlugByFile = new Map<string, string>();
const fileOrder = Object.values(F);
SRC.forEach((o, i) => {
  const file = fileOrder[i];
  srcSlugByFile.set(file, o.slug);
  const meta = schema.files.find((f) => f.path === file)!;
  const rows = tables[file] as Record<string, string>[];
  const p = page({
    slug: o.slug,
    type: "source",
    title: o.title,
    summary: `${meta.description}. ${rows.length.toLocaleString("en-US")} rows in ${file}.`,
    tags: [...o.tags, file],
    employees: o.employees,
  });
  const first = o.keyCol ? String(rows[0]?.[o.keyCol] ?? "") : "";
  const last = o.keyCol ? String(rows[rows.length - 1]?.[o.keyCol] ?? "") : "";
  fact(p, `${file} holds ${rows.length} rows (SCHEMA.json declares ${meta.rows}). First key ${first || "n/a"}, last key ${last || "n/a"}.`, [ref(file, "rows:all", "row count computed at build"), ref("SCHEMA.json", meta.path)], rows.length, "count");
  fact(p, `Format: ${meta.delimiter ? `delimiter '${meta.delimiter}'` : "JSON lines"}${meta.utf8_bom ? ", UTF-8 BOM" : ""}. Columns: ${Object.entries(meta.columns_fr_to_en).map(([fr, en]) => `${fr} (${en})`).join("; ")}.`, [ref("SCHEMA.json", meta.path)]);
  for (const dc of o.dateCols ?? []) {
    const ds = rows.map((r) => toIsoDate(String(r[dc] ?? ""))).filter((x): x is string => !!x).sort();
    if (ds.length) fact(p, `Date range of '${dc}': ${ds[0]} to ${ds[ds.length - 1]} (${ds.length} dated rows).`, [ref(file, `col:${dc}`, "min/max computed at build")]);
  }
  for (const c of o.distCols ?? []) fact(p, `Values of '${c}': ${dist(rows, c)}.`, [ref(file, `col:${c}`, "value counts computed at build")]);
  for (const q of o.quirks ?? []) fact(p, `Quirk: ${q}`, [ref("SCHEMA.json", meta.path), ref(file, "rows:all")]);
});
const srcPage = (file: string) => pages.get(srcSlugByFile.get(file)!)!;

// Extra source facts that need custom computation
{
  const p = srcPage(F.mails);
  const boxes = count(mails, (m) => String(m.boite));
  const threads = new Set(mails.map((m) => m.thread)).size;
  const withAtt = mails.filter((m) => Array.isArray(m.pieces_jointes) && (m.pieces_jointes as unknown[]).length > 0);
  const blank = mails.filter((m) => !String(m.corps ?? "").trim());
  fact(p, `${mails.length} emails in ${threads} threads across ${boxes.length} shared inboxes: ${boxes.map(([b, n]) => `${b} ${n}`).join(", ")}.`, [ref(F.mails, "rows:all")], mails.length, "count");
  fact(p, `${withAtt.length} emails list attachment filenames (${pct(withAtt.length, mails.length)}); ${blank.length} have an empty body.`, [ref(F.mails, "col:pieces_jointes"), ...sample(withAtt, 2).map((m) => ref(F.mails, String(m.id)))], withAtt.length, "count");
  const p2 = srcPage(F.teams);
  const partAsk = teams.filter((t) => t.canal === "#magasin" && /dispo|on en a|qui a du|besoin [A-Z]{4,5}-/i.test(String(t.texte)));
  fact(p2, `${partAsk.length} #magasin messages ask whether a part is available (pattern: "dispo", "on en a", "qui a du", "besoin REF").`, [ref(F.teams, "canal:#magasin", "regex count"), ...sample(partAsk, 3).map((t) => ref(F.teams, String(t.id)))], partAsk.length, "count");
  const noPart = teams.filter((t) => /pas de [A-Z]{4,5}-[A-Z]{3}-\d{3} dans le camion/i.test(String(t.texte)));
  fact(p2, `${noPart.length} Teams messages report a part missing from the van ("pas de REF dans le camion").`, [ref(F.teams, "rows:all", "regex count"), ...sample(noPart, 3).map((t) => ref(F.teams, String(t.id)))], noPart.length, "count");
}

// ---------- documents & interviews ----------
const DOC_EMP: [RegExp, string][] = [
  [/\bquotes?\b|devis|rate card|\bprices?\b|sales admin/i, TOM],
  [/invoic|billing|receivable|\bDSO\b|collections|payment follow/i, BILL],
  [/schedul|dispatch|\bP1\b|return visit|repeat visit/i, DISP],
  [/\bparts?\b|\bkit\b|\bstock\b|warehouse|warrant/i, PARTS],
];
function docPages(dir: "documents" | "entretiens", type: WikiPageType) {
  for (const name of fs.readdirSync(path.join(DATA, "context-en", dir)).sort()) {
    const file = `context-en/${dir}/${name}`;
    const lines = read(file).split("\n");
    const title = lines[0].replace(/^#\s*/, "");
    let roleLine = "";
    if (type === "interview") {
      const i = lines.findIndex((l) => l.startsWith("| Role"));
      roleLine = lines[i + 2]?.split("|")[1]?.trim() ?? "";
    }
    const slug = `${type}-${name.replace(/\.md$/, "").replace(/_/g, "-")}`;
    const text = lines.join("\n");
    const p = page({
      slug,
      type,
      title: type === "interview" ? `Interview: ${roleLine} (${name.slice(0, 2)})` : title,
      summary: type === "interview" ? `Kaoly audit interview, 16/11/2026, with the ${roleLine}. Figures are self-reported, not verified.` : (lines.find((l, j) => j > 0 && l.trim() && !l.startsWith("|") && !l.startsWith("#")) ?? title).trim(),
      tags: [dir, name, `${dir}/${name}`],
      employees: [...new Set(DOC_EMP.filter(([re]) => re.test(text)).map(([, e]) => e))],
    });
    lines.forEach((l, i) => {
      const t = l.trim();
      if (!t || t.startsWith("#") || /^\|[-\s|]+\|$/.test(t)) return;
      if (t.startsWith("| Role") || t.startsWith("| Tool") || t.startsWith("| Task") || t.startsWith("| Service |") || t.startsWith("| |") || t.startsWith("| Reference") || t.startsWith("| Manufacturer |")) return;
      if (type === "interview" && t.startsWith("Interview conducted")) return;
      if (type === "interview" && /^\| [^|]+ \| [^|]+ \| \d+ years/.test(t)) return;
      const clean = t.replace(/^[-*]\s*/, "").replace(/\*\*/g, "").replace(/\s*\|\s*/g, " | ").replace(/^\| | \|$/g, "");
      fact(p, clean, [ref(file, `line:${i + 1}`), ref(`${dir}/${name}`, "original-fr")]);
    });
  }
}
docPages("documents", "document");
docPages("entretiens", "interview");

// ---------- shared computations ----------
// contracts by client with date ranges
const contractsByClient = new Map<string, Record<string, string>[]>();
for (const c of contrats) {
  const a = contractsByClient.get(c.client_ref) ?? [];
  a.push(c);
  contractsByClient.set(c.client_ref, a);
}
const contractAt = (client: string, date: string) =>
  (contractsByClient.get(client) ?? []).find((c) => c.date_debut <= date && (!c.date_fin || date <= c.date_fin) && c.statut !== "résilié") ??
  (contractsByClient.get(client) ?? []).find((c) => c.date_debut <= date && (!c.date_fin || date <= c.date_fin));
const partsByVisit = new Map<string, Record<string, string>[]>();
for (const r of pieces) {
  const a = partsByVisit.get(r.intervention_id) ?? [];
  a.push(r);
  partsByVisit.set(r.intervention_id, a);
}
const partsSellCents = (visitId: string) =>
  sum((partsByVisit.get(visitId) ?? []).map((r) => Math.round((toCents(catByRef.get(r.ref_piece)?.prix_vente_ht) ?? 0) * (Number(r.quantite) || 1))));
const labourCents = (minutes: number | null, rateCents: number) => {
  const halfHours = Math.max(2, Math.ceil((minutes ?? 60) / 30));
  return halfHours * (rateCents / 2);
};
const RATE = { paris: { travel: 7900, hour: 9200, leak: 14500 }, lyon: { travel: 6900, hour: 8600, leak: 13500 } };
const rateRefs = [docRef("context-en/documents/grille_tarifaire_2026.md", "Travel (flat fee)"), docRef("context-en/documents/grille_tarifaire_2026.md", "Labor, per hour"), docRef("context-en/documents/grille_tarifaire_2026.md", "half-hour started")];

// invoices
const invIdfByVisit = new Map<string, Record<string, string>>();
for (const f of facIdf) if (f.intervention_id) invIdfByVisit.set(f.intervention_id, f);
const invLyonByBon = new Map<string, Record<string, string>>();
for (const f of facLyon) if (f["Réf. bon"]) invLyonByBon.set(f["Réf. bon"], f);
interface Inv { branch: "paris" | "lyon"; id: string; client: string; date: string; due: string | null; paid: string | null; ht: number; ttc: number; nature: string; reminders: number; file: string }
const invoices: Inv[] = [
  ...facIdf.map((f) => ({ branch: "paris" as const, id: f.numero, client: f.client_ref, date: toIsoDate(f.date_facture)!, due: toIsoDate(f.date_echeance), paid: toIsoDate(f.date_reglement), ht: toCents(f.montant_ht) ?? 0, ttc: toCents(f.montant_ttc) ?? 0, nature: f.nature.toLowerCase(), reminders: Number(f.nb_relances) || 0, file: F.facIdf })),
  ...facLyon.map((f) => ({ branch: "lyon" as const, id: f["N° pièce"], client: f["Code client"], date: toIsoDate(f.Date)!, due: toIsoDate(f["Echéance"]), paid: toIsoDate(f["Réglée le"]), ht: toCents(f["Total HT"]) ?? 0, ttc: toCents(f["Total TTC"]) ?? 0, nature: f.Nature.toLowerCase(), reminders: Number(f.Relances) || 0, file: F.facLyon })),
];

// ---------- company ----------
const comptes = "context-en/documents/comptes_simplifies_2024-2026.md";
const orgDoc = "context-en/documents/organigramme.md";
const sauv = "context-en/documents/procedure_sauvegarde_2026-10.md";
{
  const p = page({ slug: "company", type: "company", title: "Brévane Froid & Cuisine SAS", summary: "Commercial refrigeration and professional kitchen installer and repairer, two branches (Paris/Gennevilliers HQ, Lyon/Vénissieux), 150 staff, in safeguard proceedings since 14 Oct 2026.", tags: ["company", "overview", "safeguard"], employees: [TOM, BILL, DISP, PARTS] });
  fact(p, "Installs, maintains and repairs commercial refrigeration and professional kitchens for restaurants, cafés, bakeries, hotels and canteens in Île-de-France and the Lyon metropolitan area.", [docRef(orgDoc, "Brévane installs")]);
  fact(p, "Founded in 1994 in Gennevilliers; Vénissieux branch acquired in April 2023 (formerly Rhône Froid Service, 22 people).", [docRef(orgDoc, "Founded in 1994")]);
  fact(p, `Headcount 1 Dec 2026: 150 per org chart; HR export has ${activeStaff.length} active of ${staff.length} records.`, [docRef(orgDoc, "Headcount as of"), ref(F.staff, "rows:all", "active = no date_sortie")], activeStaff.length, "count");
  fact(p, "Revenue (€k): 12,210 (2024), 13,080 (2025), 14,150 (2026 forecast). Net income (€k): −180, −410, −660.", [docRef(comptes, "| Revenue |"), docRef(comptes, "Net income")]);
  fact(p, "Safeguard proceedings opened 14 Oct 2026: no hiring or replacements, no capex above €10k without the administrator; plan due before 30 Jun 2027 showing about €1M/year better net result.", [docRef(sauv, "No hiring"), docRef(sauv, "before June 30, 2027"), docRef(sauv, "Roughly €1M")]);
  fact(p, "The bank did not renew the €800k overdraft at its 30 Sep 2026 maturity; Lyon acquisition loan €2.1M remaining.", [docRef("context-en/documents/note_daf_tresorerie_2026-10.md", "did not renew")]);
  for (const y of ["2025", "2026"]) {
    for (const b of ["paris", "lyon"] as const) {
      const xs = invoices.filter((i) => i.branch === b && i.date.startsWith(y));
      fact(p, `Invoiced HT ${y} ${b === "paris" ? "Paris (Sage)" : "Lyon (EBP)"}: ${eur(sum(xs.map((i) => i.ht)))} over ${xs.length} invoices${y === "2026" ? " (Jan-Nov)" : ""}.`, [ref(b === "paris" ? F.facIdf : F.facLyon, `year:${y}`, "sum of HT computed at build")], sum(xs.map((i) => i.ht)), "cents");
    }
  }
  p.related = ["branch-paris", "branch-lyon", "document-procedure-sauvegarde-2026-10", "document-comptes-simplifies-2024-2026", "document-organigramme"];
}

// ---------- branches ----------
for (const b of ["paris", "lyon"] as const) {
  const site = b === "paris" ? "Gennevilliers" : "Vénissieux";
  const p = page({ slug: `branch-${b}`, type: "branch", title: b === "paris" ? "Paris branch (Gennevilliers, HQ)" : "Lyon branch (Vénissieux)", summary: b === "paris" ? "HQ since 1994. Sellsy CRM, Sage 100 invoicing, field app since 2 June 2025." : "Acquired April 2023. EBP for CRM and invoicing, paper job sheets re-keyed in Excel, no field app.", tags: [b, site, "branch"], employees: [TOM, BILL, DISP, PARTS] });
  const st = activeStaff.filter((s) => s.site === site);
  fact(p, `${st.length} active staff, of which ${st.filter(isTech).length} in the Technical department. Departments: ${count(st, (s) => s.service).map(([k, n]) => `${k} ${n}`).join(", ")}.`, [ref(F.staff, `site:${site}`, "active staff count")], st.length, "count");
  const cl = b === "paris" ? cliIdf : cliLyon;
  fact(p, `${cl.length} customer records in the ${b === "paris" ? "Sellsy" : "EBP"} CRM.`, [ref(b === "paris" ? F.cliIdf : F.cliLyon, "rows:all")], cl.length, "count");
  const vis = b === "paris" ? intIdf : intLyon;
  fact(p, `${vis.length} historical visits Dec 2024 - Nov 2026.`, [ref(b === "paris" ? F.intIdf : F.intLyon, "rows:all")], vis.length, "count");
  const ct = contrats.filter((c) => c.contrat_id.startsWith(b === "paris" ? "CT-IDF" : "CT-LY") && c.statut === "actif");
  fact(p, `${ct.length} active maintenance contracts (${count(ct, (c) => c.formule).map(([k, n]) => `${k} ${n}`).join(", ")}), annual value ${eur(sum(ct.map((c) => toCents(c.prix_annuel_ht) ?? 0)))} HT.`, [ref(F.contrats, b === "paris" ? "prefix:CT-IDF" : "prefix:CT-LY", "statut=actif")], ct.length, "count");
  if (b === "paris") fact(p, "Field app used by all Paris technicians since 2 June 2025; invoicing at D+2 instead of about D+15 (claim, see contradiction page).", [docRef("context-en/documents/deploiement_app_terrain_2025-10.md", "June 2, 2025")]);
  else {
    fact(p, "Field app rollout postponed (18 technicians × €39/month not budgeted, EBP not connected); still not deployed on 1 Dec 2026.", [docRef("context-en/documents/deploiement_app_terrain_2025-10.md", "licenses not budgeted"), docRef("context-en/documents/deploiement_app_terrain_2025-10.md", "still not deployed")]);
    fact(p, "Contracts are managed by Paris; the Lyon scheduler cannot always see them.", [docRef("context-en/entretiens/07_planificatrice_lyon.md", "Contracts are managed by Paris")]);
    fact(p, "Lyon branch director claims Lyon is more profitable than Paris; the CFO says there is no cost accounting by branch to verify it.", [docRef("context-en/documents/cr_codir_2026-09-17.md", "more profitable than Paris"), docRef("context-en/entretiens/02_daf.md", "cost accounting by branch")]);
  }
  p.related = ["company", `source-crm-${b}`, `source-invoices-${b}`, `source-visits-${b}`];
}

// ---------- departments ----------
const DEPT_EMP: Record<string, string[]> = { Commerce: [TOM], Finance: [BILL], Planification: [DISP], Technique: [DISP], Logistique: [PARTS], "Service client": [DISP, TOM], Direction: [], Installation: [DISP], Qualité: [PARTS] };
const DEPT_EN: Record<string, string> = { Technique: "Technical", Commerce: "Sales", Installation: "Installation", "Service client": "Customer Service", Logistique: "Logistics", Finance: "Finance", Direction: "Executive Management", Planification: "Scheduling", "Bureau d'études": "Engineering Office", RH: "HR", Informatique: "IT", Qualité: "Quality" };
for (const [svc, n] of count(activeStaff, (s) => s.service)) {
  const slug = `dept-${svc.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]+/g, "-").replace(/-$/, "")}`;
  const st = activeStaff.filter((s) => s.service === svc);
  const p = page({ slug, type: "department", title: `${DEPT_EN[svc] ?? svc} department (${svc})`, summary: `${n} active staff: ${count(st, (s) => s.site).map(([k, m]) => `${k} ${m}`).join(", ")}.`, tags: ["department", svc, DEPT_EN[svc] ?? svc], employees: DEPT_EMP[svc] ?? [] });
  fact(p, `Roles: ${count(st, (s) => `${s.poste} (${s.site})`).map(([k, m]) => `${k} ×${m}`).join("; ")}.`, [ref(F.staff, `service:${svc}`, "active staff grouped by poste and site")], n, "count");
  const left = staff.filter((s) => s.service === svc && s.date_sortie);
  if (left.length) fact(p, `${left.length} departures recorded in the window (${sample(left.map((s) => s.matricule), 12).join(", ")}).`, left.slice(0, 5).map((s) => ref(F.staff, s.matricule, `left ${s.date_sortie}`)), left.length, "count");
  const orgLine = lineCache.get(orgDoc) ?? read(orgDoc).split("\n");
  const head = orgLine.findIndex((l) => l.includes(`— ${DEPT_EN[svc]} (`));
  if (head >= 0) fact(p, `Org chart section: ${orgLine[head].replace(/^#+\s*/, "")}.`, [ref(orgDoc, `line:${head + 1}`)]);
  p.related = ["company", "source-staff", "document-organigramme"];
}

// ---------- contradictions helper ----------
function contradiction(slug: string, title: string, c: WikiContradiction, employees: string[], tags: string[], extra: (p: WikiPage) => void = () => {}) {
  const p = page({ slug: `contradiction-${slug}`, type: "contradiction", title, summary: `${c.verdict.replace("_", " ")}: "${c.claim}" (${c.claimed_by}) vs data: ${c.finding}`, tags: ["contradiction", ...tags], employees, contradiction: c });
  fact(p, `Claim (${c.claimed_by}): ${c.claim}`, c.claim_sources);
  fact(p, `Data: ${c.finding}`, c.finding_sources);
  extra(p);
  return p;
}

// ---------- quotes (Tom) ----------
{
  const p = page({ slug: "topic-quotes", type: "topic", title: "Quotes: pipeline, statuses and conversion", summary: "Every quote in the Sellsy export, both branches: status mix, open pipeline, conversion by work type.", tags: ["quotes", "devis", "pipeline", "conversion", "sales administration"], employees: [TOM] });
  const open = devis.filter((d) => d.statut === "en_attente" || d.statut === "a_envoyer");
  fact(p, `${devis.length} quotes: ${dist(devis, "statut")}.`, [ref(F.devis, "col:statut")], devis.length, "count");
  for (const s of ["en_attente", "a_envoyer"]) {
    const xs = devis.filter((d) => d.statut === s);
    const ages = xs.map((d) => daysBetween(d.date_demande, EXPORT_DATE));
    fact(p, `${xs.length} quotes in status '${s}' worth ${eur(sum(xs.map((d) => toCents(d.montant_ht) ?? 0)))} HT; median age ${median(ages)} days at export (oldest ${Math.max(...ages)} days).`, [ref(F.devis, `statut:${s}`), ...sample(xs, 4).map((d) => ref(F.devis, d.devis_id))], sum(xs.map((d) => toCents(d.montant_ht) ?? 0)), "cents");
  }
  const decided = devis.filter((d) => d.statut === "accepte" || d.statut === "refuse" || d.statut === "sans_reponse");
  for (const [obj] of count(decided, (d) => d.objet).slice(0, 6)) {
    const xs = decided.filter((d) => d.objet === obj);
    const acc = xs.filter((d) => d.statut === "accepte");
    fact(p, `'${obj}': ${xs.length} decided quotes, ${pct(acc.length, xs.length)} accepted, median amount ${eur(median(xs.map((d) => toCents(d.montant_ht) ?? 0)) ?? 0)} HT.`, [ref(F.devis, `objet:${obj}`, "statut in accepte/refuse/sans_reponse")]);
  }
  for (const b of ["Gennevilliers", "Vénissieux"]) {
    const xs = decided.filter((d) => d.agence === b);
    fact(p, `${b}: ${xs.length} decided quotes, acceptance ${pct(xs.filter((d) => d.statut === "accepte").length, xs.length)}, no answer ${pct(xs.filter((d) => d.statut === "sans_reponse").length, xs.length)}.`, [ref(F.devis, `agence:${b}`)]);
  }
  fact(p, `Lead sources: ${dist(devis, "origine")}.`, [ref(F.devis, "col:origine")]);
  fact(p, `Drafted by: ${dist(devis, "redige_par", 6)}.`, [ref(F.devis, "col:redige_par")]);
  fact(p, "Quotes above €20k are reviewed and signed by the CEO weekly.", [docRef("context-en/entretiens/01_presidente.md", "Review and sign quotes")]);
  fact(p, "A simple replacement quote takes about 30 min (25/week); an installation quote about 3 h (4/week); three sales administration assistants for both sites.", [docRef("context-en/entretiens/13_adv_devis.md", "Draft a simple replacement quote"), docRef("context-en/entretiens/13_adv_devis.md", "Draft an installation quote"), docRef("context-en/entretiens/13_adv_devis.md", "Three assistants")]);
  fact(p, "A replacement quote is always: the appliance, its current equivalent, installation, removal of the old one.", [docRef("context-en/entretiens/13_adv_devis.md", "A replacement quote is always")]);
  p.related = ["topic-quote-delays", "topic-rates", "topic-price-list", "topic-lost-quote-requests", "source-quotes"];
}
{
  const p = page({ slug: "topic-quote-delays", type: "topic", title: "Quote delays: request to sent, and effect on acceptance", summary: "Days from quote request to sending, by quarter and branch, and how acceptance falls with delay.", tags: ["quotes", "delay", "turnaround", "48 hours", "acceptance"], employees: [TOM] });
  const sent = devis.filter((d) => d.date_envoi && d.date_demande).map((d) => ({ d, days: daysBetween(d.date_demande, d.date_envoi) }));
  const byQ = new Map<string, number[]>();
  for (const { d, days } of sent) {
    const q = `${d.date_demande.slice(0, 4)}-Q${Math.floor((Number(d.date_demande.slice(5, 7)) - 1) / 3) + 1}`;
    byQ.set(q, [...(byQ.get(q) ?? []), days]);
  }
  const qs = [...byQ.entries()].sort();
  fact(p, `Median days request→sent by quarter of request: ${qs.map(([q, xs]) => `${q} ${median(xs)}d (n=${xs.length})`).join(", ")}.`, [ref(F.devis, "cols:date_demande,date_envoi", "median per quarter")]);
  for (const b of ["Gennevilliers", "Vénissieux"]) {
    const xs = sent.filter((s) => s.d.agence === b).map((s) => s.days);
    fact(p, `${b}: median ${median(xs)} days request→sent; ${pct(xs.filter((x) => x <= 2).length, xs.length)} sent within 2 days.`, [ref(F.devis, `agence:${b}`)], median(xs) ?? 0, "days");
  }
  const buckets: [string, (x: number) => boolean][] = [["0-2 days", (x) => x <= 2], ["3-7 days", (x) => x > 2 && x <= 7], ["8-14 days", (x) => x > 7 && x <= 14], [">14 days", (x) => x > 14]];
  const dec = sent.filter((s) => ["accepte", "refuse", "sans_reponse"].includes(s.d.statut));
  fact(p, `Acceptance by delay: ${buckets.map(([l, fn]) => { const xs = dec.filter((s) => fn(s.days)); return `${l} ${pct(xs.filter((s) => s.d.statut === "accepte").length, xs.length)} (n=${xs.length})`; }).join(", ")}.`, [ref(F.devis, "cols:date_demande,date_envoi,statut", "acceptance per delay bucket")]);
  const quoteBox = mails.filter((m) => m.boite === "devis@brevane-fc.fr");
  const byThread = new Map<string, Record<string, unknown>[]>();
  for (const m of quoteBox) byThread.set(String(m.thread), [...(byThread.get(String(m.thread)) ?? []), m]);
  const resp: number[] = [];
  for (const ms of byThread.values()) {
    ms.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const first = ms[0];
    if (first.de === "devis@brevane-fc.fr") continue;
    const reply = ms.find((m) => m.de === "devis@brevane-fc.fr");
    if (reply) resp.push((Date.parse(String(reply.date)) - Date.parse(String(first.date))) / 3_600_000);
  }
  const inbound = quoteBox.filter((m) => m.de !== "devis@brevane-fc.fr").length;
  if (quoteBox.length) fact(p, `devis@ inbox: ${quoteBox.length} emails (${inbound} inbound, ${quoteBox.length - inbound} sent from devis@) in ${byThread.size} threads; ${resp.length ? `median first reply ${median(resp)?.toFixed(1)} h (n=${resp.length})` : "no thread shows an inbound request followed by a devis@ reply, so reply time cannot be measured from email"}.`, [ref(F.mails, "boite:devis@brevane-fc.fr", "thread analysis")], quoteBox.length, "count");
  p.related = ["topic-quotes", "contradiction-quote-turnaround"];
  const recent = sent.filter((s) => s.d.date_demande >= "2026-07-01").map((s) => s.days);
  const early = sent.filter((s) => s.d.date_demande < "2025-07-01").map((s) => s.days);
  const allDays = sent.map((s) => s.days);
  const within2 = allDays.filter((x) => x <= 2).length;
  contradiction("quote-turnaround", "Quote turnaround: '48 hours' vs data", {
    claim: "Quotes used to go out in 2 days / 48 hours; now closer to a week.",
    claimed_by: "Sales Director (CODIR 17 Sep 2026) and field sales rep (interview 12)",
    claim_sources: [docRef("context-en/documents/cr_codir_2026-09-17.md", "we used to be at 2 days"), docRef("context-en/entretiens/12_commercial_terrain.md", "Our quotes go out in 48 hours")],
    finding: `Median request→sent is ${median(allDays)} days over ${allDays.length.toLocaleString("en-US")} sent quotes; only ${(Math.round((within2 / allDays.length) * 1000) / 10).toFixed(1)}% (${within2.toLocaleString("en-US")} of ${allDays.length.toLocaleString("en-US")}) went out within 2 days. By request date: median ${median(early)} days Dec 2024-Jun 2025, ${median(recent)} days since Jul 2026.`,
    finding_sources: [ref(F.devis, "cols:date_demande,date_envoi", "median by period")],
    verdict: (median(early) ?? 0) > 2 ? "contradicted" : (median(recent) ?? 0) >= 5 ? "supported" : "partly_supported",
  }, [TOM], ["quotes", "delay"]);
}
{
  const p = page({ slug: "topic-lost-quote-requests", type: "topic", title: "Quote requests from technicians that never became quotes", summary: "Visits closed with 'quote to do' (devis_a_faire) and whether a quote links back to them.", tags: ["quotes", "devis_a_faire", "technician", "lost", "upsell"], employees: [TOM] });
  const linked = new Set(devis.map((d) => d.intervention_liee).filter(Boolean));
  const idf = intIdf.filter((v) => v.resultat === "devis_a_faire");
  const ly = intLyon.filter((v) => v["Résultat"] === "devis a faire");
  const idfMiss = idf.filter((v) => !linked.has(v.intervention_id));
  const lyMiss = ly.filter((v) => !linked.has(v["N° bon"]));
  fact(p, `Paris: ${idf.length} visits ended 'devis_a_faire'; ${idfMiss.length} (${pct(idfMiss.length, idf.length)}) have no quote with intervention_liee pointing to them.`, [ref(F.intIdf, "resultat:devis_a_faire"), ref(F.devis, "col:intervention_liee"), ...sample(idfMiss, 3).map((v) => ref(F.intIdf, v.intervention_id))], idfMiss.length, "count");
  fact(p, `Lyon: ${ly.length} job sheets ended 'devis a faire'; ${lyMiss.length} (${pct(lyMiss.length, ly.length)}) have no linked quote.`, [ref(F.intLyon, "Résultat:devis a faire"), ref(F.devis, "col:intervention_liee"), ...sample(lyMiss, 3).map((v) => ref(F.intLyon, v["N° bon"]))], lyMiss.length, "count");
  fact(p, "Sales admin: technician quote requests arrive on paper or as a note in the report and are sometimes found a week later.", [docRef("context-en/entretiens/13_adv_devis.md", "scrap of paper")]);
  // repeat-breakdown customers without contract (sales rep wants them)
  const since = "2025-12-01";
  const brk = intIdf.filter((v) => v.type === "depannage" && v.date_demande >= since && !v.contrat_id);
  const per = count(brk, (v) => v.client_ref).filter(([, n]) => n >= 3);
  fact(p, `${per.length} Paris customers had 3+ out-of-contract breakdown visits in the last 12 months (contract prospects). Top: ${per.slice(0, 5).map(([c, n]) => `${c} (${n})`).join(", ")}.`, [ref(F.intIdf, "type:depannage,no contrat_id,since 2025-12-01"), docRef("context-en/entretiens/12_commercial_terrain.md", "three breakdowns a year")], per.length, "count");
  p.related = ["topic-quotes"];
}
{
  const p = page({ slug: "topic-rates", type: "topic", title: "Rate card 2026 and contract plans", summary: "Out-of-contract rates per branch and the three maintenance plans (Essentiel, Confort, Premium).", tags: ["rates", "rate card", "tarif", "pricing", "labour", "travel", "contract plans"], employees: [TOM, BILL] });
  const g = "context-en/documents/grille_tarifaire_2026.md";
  const c = "context-en/documents/conditions_contrats_2026.md";
  fact(p, "Travel flat fee: Paris €79 HT, Lyon €69 HT.", [docRef(g, "Travel (flat fee)")], 7900, "cents");
  fact(p, "Labour per hour: Paris €92 HT, Lyon €86 HT; billed per half-hour started, one-hour minimum.", [docRef(g, "Labor, per hour"), docRef(g, "half-hour started")], 9200, "cents");
  fact(p, "Regulatory leak inspection flat fee: Paris €145 HT, Lyon €135 HT. Pre-quote visit free.", [docRef(g, "leak inspection"), docRef(g, "Pre-quote visit")], 14500, "cents");
  fact(p, "Parts are billed at catalogue selling price (stock/catalogue_pieces.csv). Saturday/on-call surcharge +50% labour, not tracked in exports.", [docRef(g, "Parts: catalog"), docRef(g, "Saturday")]);
  fact(p, "Plans (annual HT): Essentiel €480 + €60/machine, Confort €890 + €110/machine, Premium €1,450 + €190/machine; reps may discount up to 10%.", [docRef(c, "Annual price excl. VAT"), docRef(c, "up to a 10% discount")]);
  fact(p, "Breakdown coverage: travel included in all plans; labour billed on Essentiel, included on Confort/Premium; parts billed except on Premium.", [docRef(c, "Breakdown repair: travel"), docRef(c, "Breakdown repair: labor"), docRef(c, "Breakdown repair: parts")]);
  fact(p, "Response time: Essentiel 48 business hours, Confort 24, Premium 4 hours (P1). Leak inspection included in all plans.", [docRef(c, "Guaranteed response time")]);
  fact(p, "Return visits: travel never billed again; return labour billed only to out-of-contract customers. Absent out-of-contract customer pays travel; contract customer pays nothing.", [docRef(c, "return travel"), docRef(c, "Return labor is only billed"), docRef(c, "absent at the appointment")]);
  const act = contrats.filter((x) => x.statut === "actif");
  const LIST: Record<string, [number, number]> = { Essentiel: [48000, 6000], Confort: [89000, 11000], Premium: [145000, 19000] };
  const dev = act.map((x) => { const [b, per] = LIST[x.formule]; const list = b + per * (Number(x.nb_equipements) || 0); return ((toCents(x.prix_annuel_ht) ?? 0) - list) / list; });
  fact(p, `Active contracts vs 2026 list price: ${pct(dev.filter((d) => Math.abs(d) > 0.1).length, dev.length)} deviate by more than 10%; ${pct(dev.filter((d) => d < -0.1).length, dev.length)} are more than 10% below list.`, [ref(F.contrats, "statut:actif", "price vs tier formula"), docRef(c, "roughly 10%")]);
  p.related = ["topic-quotes", "topic-price-list", "topic-contracts", "document-grille-tarifaire-2026", "document-conditions-contrats-2026"];
}
{
  const p = page({ slug: "topic-price-list", type: "topic", title: "Parts price list (catalogue) and margins", summary: `${catalogue.length} parts with buy and sell prices; families, brands, margins.`, tags: ["price list", "catalogue", "parts", "margin", "pricing"], employees: [TOM, PARTS] });
  const m = catalogue.map((r) => ({ r, buy: toCents(r.prix_achat_ht) ?? 0, sell: toCents(r.prix_vente_ht) ?? 0 }));
  fact(p, `${catalogue.length} catalogue parts. Median markup sell/buy ${median(m.map((x) => x.sell / x.buy))?.toFixed(2)}×. Sell price range ${eur(Math.min(...m.map((x) => x.sell)))}-${eur(Math.max(...m.map((x) => x.sell)))}.`, [ref(F.catalogue, "rows:all", "computed")]);
  for (const [fam, n] of count(catalogue, (r) => r.famille)) {
    const xs = m.filter((x) => x.r.famille === fam);
    fact(p, `Family ${fam} (${xs[0].r.libelle.replace(/\s+\S+\s+\d+$/, "")}): ${n} refs, median sell ${eur(median(xs.map((x) => x.sell)) ?? 0)} HT, brands ${[...new Set(xs.map((x) => x.r.marque))].join("/")}.`, [ref(F.catalogue, `famille:${fam}`), ref(F.catalogue, xs[0].r.ref)]);
  }
  p.related = ["topic-rates", "topic-parts-aliases", "source-parts-catalogue"];
}

// ---------- billing ----------
const unbilled: { branch: "paris" | "lyon"; id: string; cents: number; type: string; date: string; client: string }[] = [];
// Paris: the canonical evidence method (web/lib/evidence/facts.ts, fact unbilled_63k in the evidence manifest),
// so the wiki shows the same 484 visits and amount as the app.
const unbilledIdf = findUnbilledCandidates(loadRaw(DATA));
for (const c of unbilledIdf.candidates) unbilled.push({ branch: "paris", id: c.intervention_id, cents: c.value_cents, type: c.type, date: c.date, client: c.client_ref });
for (const v of intLyon) {
  const d = toIsoDate(v["Date interv"]) ?? toIsoDate(v["Date demande"]);
  if (!d || v.Etat !== "TERMINEE" || d >= CUTOFF_6W) continue;
  if (!["DEP", "RETOUR", "CTRL FLUIDE"].includes(v.Type) || invLyonByBon.has(v["N° bon"]) || contractAt(v["Code client"], d)) continue;
  const cents = v.Type === "CTRL FLUIDE" ? RATE.lyon.leak : (v.Type === "DEP" ? RATE.lyon.travel : 0) + labourCents(toMinutes(v["Durée"]), RATE.lyon.hour) + partsSellCents(v["N° bon"]);
  unbilled.push({ branch: "lyon", id: v["N° bon"], cents, type: v.Type, date: d, client: v["Code client"] });
}
{
  const p = page({ slug: "topic-unbilled-work", type: "topic", title: "Unbilled work: completed out-of-contract visits with no invoice", summary: "Completed out-of-contract visits older than six weeks with no invoice, valued at the 2026 rate card plus catalogue parts.", tags: ["unbilled", "billing", "invoices", "revenue leakage", "lost money"], employees: [BILL] });
  for (const b of ["paris", "lyon"] as const) {
    const xs = unbilled.filter((u) => u.branch === b);
    const file = b === "paris" ? F.intIdf : F.intLyon;
    if (b === "paris") fact(p, `Paris: ${xs.length} completed out-of-contract visits (${count(xs, (u) => u.type).map(([k, n]) => `${k} ${n}`).join(", ")}) dated before ${CUTOFF_6W} have no invoice after conservative offsets (no contract on the visit, machine or customer; no unlinked invoice for the customer within 60 days; unresolved visits dropped). Estimated value at the 2026 rate card: ${eurExact(sum(xs.map((u) => u.cents)))} excl. VAT.`, [ref(file, "statut=terminee, no contract, no matching invoice, offsets", "evidence manifest fact unbilled_63k"), ref(F.facIdf, "col:intervention_id"), ...rateRefs, ...sample(xs, 3).map((u) => ref(file, u.id))], sum(xs.map((u) => u.cents)), "cents");
    else fact(p, `Lyon: ${xs.length} completed out-of-contract job sheets (${count(xs, (u) => u.type).map(([k, n]) => `${k} ${n}`).join(", ")}) dated before ${CUTOFF_6W} have no invoice with the same job number. No amount is given: many Lyon invoices have no job number, so this count is an upper bound.`, [ref(file, "Etat=TERMINEE, no contract, no matching invoice", "join to invoices on Réf. bon"), ref(F.facLyon, "col:Réf. bon"), ...sample(xs, 3).map((u) => ref(file, u.id))], xs.length, "count");
    const byY = count(xs, (u) => u.date.slice(0, 4));
    fact(p, `${b === "paris" ? "Paris" : "Lyon"} unbilled visits by year: ${byY.map(([y, n]) => `${y} ${n}`).join(", ")}.`, [ref(file, "computed")]);
  }
  const lyNoRef = facLyon.filter((f) => f.Nature === "INTERVENTION" && !f["Réf. bon"]);
  fact(p, `Caveat: ${lyNoRef.length} Lyon INTERVENTION invoices have a blank 'Réf. bon', so they cannot be matched to a job sheet; some Lyon visits counted above may be billed on those invoices.`, [ref(F.facLyon, "Nature=INTERVENTION, Réf. bon blank"), ...sample(lyNoRef, 2).map((f) => ref(F.facLyon, f["N° pièce"]))], lyNoRef.length, "count");
  const top = count(unbilled, (u) => u.client).slice(0, 5);
  fact(p, `Customers with the most unbilled visits: ${top.map(([c, n]) => `${c} (${n})`).join(", ")}.`, [ref(F.intIdf, "computed"), ref(F.intLyon, "computed")]);
  fact(p, "Contract rule: a report not invoiced six weeks after the visit is never invoiced; service calls are invoiced at month end at the latest.", [docRef("context-en/documents/conditions_contrats_2026.md", "six weeks after")]);
  fact(p, "Method: contract visits are excluded even where labour or parts should be billed (Essentiel labour, Essentiel/Confort parts), so the estimate is a floor.", [docRef("context-en/documents/conditions_contrats_2026.md", "Breakdown repair: labor")]);
  // parts mentioned as replaced but not logged
  const refRe = /\b([A-Z]{4,5}-[A-Z]{3}-\d{3})\b/;
  const replaced = intIdf.filter((v) => v.resultat === "resolu" && /remplac|chang/i.test(v.compte_rendu) && refRe.test(v.compte_rendu) && !partsByVisit.has(v.intervention_id));
  fact(p, `${replaced.length} resolved Paris visits say a part was replaced (ref in the report) but have no row in pieces_utilisees, so the part may not reach the invoice.`, [ref(F.intIdf, "col:compte_rendu", "regex replaced + REF"), ref(F.pieces, "col:intervention_id"), ...sample(replaced, 3).map((v) => ref(F.intIdf, v.intervention_id))], replaced.length, "count");
  p.related = ["topic-invoices", "contradiction-bill-everything", "topic-contracts"];
  const paris = unbilled.filter((u) => u.branch === "paris");
  contradiction("bill-everything", "'We bill everything we do' vs unbilled visits", {
    claim: "I'm sure we bill everything we do. The technicians have work orders, the work orders go to billing.",
    claimed_by: "CEO (interview 01)",
    claim_sources: [docRef("context-en/entretiens/01_presidente.md", "I'm sure we bill everything")],
    finding: `${paris.length} completed out-of-contract Paris visits older than six weeks have no invoice after conservative offsets: ${eurExact(sum(paris.map((u) => u.cents)))} excl. VAT at the 2026 rate card. Lyon is not valued (many Lyon invoices have no job number).`,
    finding_sources: [ref(F.intIdf, "computed"), ref(F.intLyon, "computed"), ref(F.facIdf, "col:intervention_id"), ref(F.facLyon, "col:Réf. bon"), ...rateRefs],
    verdict: unbilled.length > 50 ? "contradicted" : "supported",
  }, [BILL], ["billing", "unbilled"]);
}
{
  const p = page({ slug: "topic-invoices", type: "topic", title: "Invoices and invoicing delay", summary: "Invoice volumes, natures and the delay between a visit and its invoice, Paris before/after the app vs Lyon.", tags: ["invoices", "billing", "invoicing delay", "field app"], employees: [BILL] });
  for (const b of ["paris", "lyon"] as const) {
    const xs = invoices.filter((i) => i.branch === b);
    fact(p, `${b === "paris" ? "Paris" : "Lyon"}: ${xs.length} invoices, natures ${count(xs, (i) => i.nature).map(([k, n]) => `${k} ${n}`).join(", ")}; total HT ${eur(sum(xs.map((i) => i.ht)))}.`, [ref(b === "paris" ? F.facIdf : F.facLyon, "rows:all")], sum(xs.map((i) => i.ht)), "cents");
  }
  const idfDelay = (before: boolean) => intIdf.flatMap((v) => { const inv = invIdfByVisit.get(v.intervention_id); const d = toIsoDate(v.debut_intervention); if (!inv || !d || (d < APP_DATE) !== before) return []; return [daysBetween(d, inv.date_facture)]; });
  const pre = idfDelay(true), post = idfDelay(false);
  const ly = intLyon.flatMap((v) => { const inv = invLyonByBon.get(v["N° bon"]); const d = toIsoDate(v["Date interv"]); const fd = inv && toIsoDate(inv.Date); return d && fd ? [daysBetween(d, fd)] : []; });
  const rekey = intLyon.flatMap((v) => { const a = toIsoDate(v["Date interv"]); const b = toIsoDate(v["Saisi le"]); return a && b ? [daysBetween(a, b)] : []; });
  fact(p, `Visit→invoice median: Paris before app (to ${APP_DATE}) ${median(pre)} days (n=${pre.length}); Paris with app ${median(post)} days (n=${post.length}); Lyon ${median(ly)} days (n=${ly.length}).`, [ref(F.intIdf, "col:debut_intervention"), ref(F.facIdf, "col:date_facture"), ref(F.intLyon, "col:Date interv"), ref(F.facLyon, "col:Date")]);
  fact(p, `Lyon job sheets are re-keyed a median ${median(rekey)} days after the visit ('Saisi le' minus 'Date interv').`, [ref(F.intLyon, "cols:Date interv,Saisi le")], median(rekey) ?? 0, "days");
  p.related = ["topic-unbilled-work", "topic-overdue", "contradiction-app-invoicing-speed"];
  contradiction("app-invoicing-speed", "Field app: invoicing at D+2 instead of D+15", {
    claim: "Since the app, Paris invoicing goes out at D+2 instead of around D+15; Lyon invoices go out two to three weeks late.",
    claimed_by: "Operations Director (app rollout note, Oct 2025) and CFO (cash note, Oct 2026)",
    claim_sources: [docRef("context-en/documents/deploiement_app_terrain_2025-10.md", "D+2"), docRef("context-en/documents/note_daf_tresorerie_2026-10.md", "two to three weeks late")],
    finding: `Median visit→invoice: Paris before app ${median(pre)} d, Paris with app ${median(post)} d, Lyon ${median(ly)} d.`,
    finding_sources: [ref(F.intIdf, "computed"), ref(F.facIdf, "computed"), ref(F.intLyon, "computed"), ref(F.facLyon, "computed")],
    verdict: Math.abs((median(post) ?? 0) - 2) <= 2 && Math.abs((median(pre) ?? 0) - 15) <= 5 ? "supported" : "partly_supported",
  }, [BILL], ["billing", "field app"]);
}
{
  const p = page({ slug: "topic-overdue", type: "topic", title: "Overdue invoices and payment delays", summary: "Unpaid invoices past due at 1 Dec 2026, ageing, reminders, and payment delays by customer type.", tags: ["overdue", "receivables", "collections", "DSO", "relance", "reminders", "cash"], employees: [BILL] });
  const overdue = invoices.filter((i) => !i.paid && i.due && i.due < EXPORT_DATE);
  const unpaid = invoices.filter((i) => !i.paid);
  for (const b of ["paris", "lyon"] as const) {
    const xs = overdue.filter((i) => i.branch === b);
    const age = (lo: number, hi: number) => xs.filter((i) => { const d = daysBetween(i.due!, EXPORT_DATE); return d > lo && d <= hi; });
    const bk: [string, Inv[]][] = [["1-30", age(0, 30)], ["31-60", age(30, 60)], ["61-90", age(60, 90)], [">90", age(90, 1e9)]];
    fact(p, `${b === "paris" ? "Paris" : "Lyon"}: ${xs.length} overdue invoices, ${eur(sum(xs.map((i) => i.ttc)))} TTC. Days past due: ${bk.map(([l, a]) => `${l}d ${a.length} (${eur(sum(a.map((i) => i.ttc)))})`).join(", ")}. ${pct(xs.filter((i) => i.reminders === 0).length, xs.length)} have no reminder.`, [ref(b === "paris" ? F.facIdf : F.facLyon, "unpaid, due < 2026-12-01"), ...sample(xs.sort((a, c) => c.ttc - a.ttc), 3).map((i) => ref(i.file, i.id))], sum(xs.map((i) => i.ttc)), "cents");
  }
  const small = overdue.filter((i) => i.ttc < 50000);
  fact(p, `${small.length} overdue invoices are under €500 TTC (${eur(sum(small.map((i) => i.ttc)))}); ${pct(small.filter((i) => i.reminders === 0).length, small.length)} of them have no reminder.`, [ref(F.facIdf, "computed"), ref(F.facLyon, "computed"), docRef("context-en/entretiens/11_chargee_recouvrement.md", "small invoices")], small.length, "count");
  const top = count(overdue, (i) => i.client).slice(0, 8).map(([c]) => ({ c, s: sum(overdue.filter((i) => i.client === c).map((i) => i.ttc)) })).sort((a, b) => b.s - a.s);
  fact(p, `Customers with most overdue invoices: ${top.map((t) => `${t.c || "(no customer ref)"} ${eur(t.s)}`).join(", ")}.`, [ref(F.facIdf, "computed"), ref(F.facLyon, "computed")]);
  const paidDays = (xs: Inv[]) => xs.filter((i) => i.paid).map((i) => daysBetween(i.date, i.paid!));
  for (const b of ["paris", "lyon"] as const) {
    const d = paidDays(invoices.filter((i) => i.branch === b));
    fact(p, `${b === "paris" ? "Paris" : "Lyon"} paid invoices: median ${median(d)} days invoice→payment, mean ${(sum(d) / d.length).toFixed(0)} days.`, [ref(b === "paris" ? F.facIdf : F.facLyon, "cols:date,paid")], median(d) ?? 0, "days");
  }
  const chainSet = new Set(cliIdf.filter((c) => c.enseigne_groupe).map((c) => c.id_client));
  const chainD = paidDays(invoices.filter((i) => i.branch === "paris" && chainSet.has(i.client)));
  const indD = paidDays(invoices.filter((i) => i.branch === "paris" && !chainSet.has(i.client)));
  fact(p, `Paris chain customers (enseigne_groupe set) pay a median ${median(chainD)} days after invoice vs ${median(indD)} days for others; ${pct(chainD.filter((x) => x > 90).length, chainD.length)} of chain payments take over 90 days.`, [ref(F.facIdf, "computed"), ref(F.cliIdf, "col:enseigne_groupe")]);
  const recv = sum(unpaid.map((i) => i.ttc));
  const rev12 = sum(invoices.filter((i) => i.date >= "2025-12-01" && i.date < EXPORT_DATE).map((i) => i.ttc));
  const dso = Math.round((recv / rev12) * 365);
  fact(p, `Unpaid TTC at export: ${eur(recv)} (CFO balance sheet says €3,470k at 30 Nov 2026). Computed DSO = unpaid / last-12-month TTC invoiced × 365 = ${dso} days.`, [ref(F.facIdf, "computed"), ref(F.facLyon, "computed"), docRef(comptes, "Trade receivables")], dso, "days");
  fact(p, "Only one collections person for both sites; follow-ups done 'when there is time'.", [docRef("context-en/documents/note_daf_tresorerie_2026-10.md", "only one person in collections")]);
  p.related = ["topic-invoices", "contradiction-dso", "contradiction-chains-pay-late"];
  contradiction("dso", "DSO 'around 50 days' vs computed", {
    claim: "Our DSO is around 50 days.",
    claimed_by: "CFO (interview 02, cash note Oct 2026)",
    claim_sources: [docRef("context-en/entretiens/02_daf.md", "DSO is around 50 days"), docRef("context-en/documents/note_daf_tresorerie_2026-10.md", "50 days")],
    finding: `Unpaid invoices at export total ${eur(recv)} TTC against ${eur(rev12)} TTC invoiced in the last 12 months: DSO ≈ ${dso} days.`,
    finding_sources: [ref(F.facIdf, "computed"), ref(F.facLyon, "computed")],
    verdict: Math.abs(dso - 50) <= 10 ? "supported" : "contradicted",
  }, [BILL], ["receivables", "DSO"]);
  contradiction("chains-pay-late", "Chains pay at 90-120 days", {
    claim: "The chains pay at their own pace, 90, 120 days.",
    claimed_by: "Collections specialist (interview 11)",
    claim_sources: [docRef("context-en/entretiens/11_chargee_recouvrement.md", "90, 120 days")],
    finding: `Paris chain customers pay a median ${median(chainD)} days after invoice (others ${median(indD)}); ${pct(chainD.filter((x) => x > 90).length, chainD.length)} of chain payments exceed 90 days.`,
    finding_sources: [ref(F.facIdf, "computed"), ref(F.cliIdf, "col:enseigne_groupe")],
    verdict: (median(chainD) ?? 0) >= 90 ? "supported" : (median(chainD) ?? 0) > (median(indD) ?? 0) ? "partly_supported" : "contradicted",
  }, [BILL], ["receivables", "chains"]);
}
{
  const p = page({ slug: "topic-contracts", type: "topic", title: "Maintenance contracts: renewals and disputes", summary: "Active contracts, express-renewal losses, renewals due, and Lyon billing disputes on contract customers.", tags: ["contracts", "renewal", "express renewal", "disputes", "Confort", "Premium"], employees: [BILL, TOM] });
  const exp = contrats.filter((c) => c.reconduction === "expresse" && c.statut === "échu non renouvelé");
  fact(p, `${exp.length} express-renewal contracts expired without renewal, losing ${eur(sum(exp.map((c) => toCents(c.prix_annuel_ht) ?? 0)))} HT of annual revenue.`, [ref(F.contrats, "reconduction=expresse, statut=échu non renouvelé"), docRef("context-en/documents/conditions_contrats_2026.md", "express renewal"), ...sample(exp, 3).map((c) => ref(F.contrats, c.contrat_id))], sum(exp.map((c) => toCents(c.prix_annuel_ht) ?? 0)), "cents");
  const due = contrats.filter((c) => c.statut === "actif" && c.reconduction === "expresse" && c.date_fin >= EXPORT_DATE && c.date_fin <= "2027-01-31");
  fact(p, `${due.length} active express-renewal contracts end between ${EXPORT_DATE} and 2027-01-31 (${eur(sum(due.map((c) => toCents(c.prix_annuel_ht) ?? 0)))} HT/year); proposals must go out at least one month before expiry.`, [ref(F.contrats, "actif, expresse, date_fin in window"), docRef("context-en/documents/conditions_contrats_2026.md", "at least one month before expiry"), ...sample(due, 3).map((c) => ref(F.contrats, c.contrat_id))], due.length, "count");
  const lyDisp = facLyon.filter((f) => f.Nature === "INTERVENTION").filter((f) => { const d = toIsoDate(f.Date)!; const c = contractAt(f["Code client"], d); return c && (c.formule === "Premium" || c.formule === "Confort"); });
  fact(p, `${lyDisp.length} Lyon INTERVENTION invoices went to customers with a Confort or Premium contract active on the invoice date (travel included, labour included): dispute risk.`, [ref(F.facLyon, "Nature=INTERVENTION"), ref(F.contrats, "prefix:CT-LY"), ...sample(lyDisp, 3).map((f) => ref(F.facLyon, f["N° pièce"]))], lyDisp.length, "count");
  p.related = ["topic-rates", "contradiction-lyon-confort-billing", "source-contracts"];
  contradiction("lyon-confort-billing", "Lyon bills call-out fees to contract customers", {
    claim: "Contracts are managed by Paris; we sometimes bill the call-out fee to Confort customers and they complain.",
    claimed_by: "Lyon scheduler (interview 07); CFO cash note",
    claim_sources: [docRef("context-en/entretiens/07_planificatrice_lyon.md", "bill the call-out fee"), docRef("context-en/documents/note_daf_tresorerie_2026-10.md", "billed in error")],
    finding: `${lyDisp.length} Lyon INTERVENTION invoices were issued to customers with an active Confort/Premium contract on the invoice date.`,
    finding_sources: [ref(F.facLyon, "computed"), ref(F.contrats, "computed")],
    verdict: lyDisp.length > 0 ? "supported" : "contradicted",
  }, [BILL], ["contracts", "lyon"]);
}

// ---------- dispatch ----------
{
  const p = page({ slug: "topic-planning", type: "topic", title: "Planning 1-5 Dec 2026: planned visits and roster", summary: "Live schedule week: visits per day and branch, statuses, P1s, technicians on duty.", tags: ["planning", "schedule", "dispatch", "roster", "this week"], employees: [DISP, PARTS] });
  for (const d of [...new Set(plan.map((x) => x.date_prevue))].sort()) {
    const xs = plan.filter((x) => x.date_prevue === d);
    const onDuty = roster.filter((r) => r.date === d && r.statut === "travail").length;
    const off = roster.filter((r) => r.date === d && r.statut !== "travail");
    fact(p, `${d}: ${xs.length} planned visits (Paris ${xs.filter((x) => x.agence === "Gennevilliers").length}, Lyon ${xs.filter((x) => x.agence === "Vénissieux").length}; P1 ${xs.filter((x) => x.priorite === "P1").length}); ${onDuty} technicians working, ${off.length} absent (${count(off, (r) => r.statut).map(([k, n]) => `${k} ${n}`).join(", ") || "none"}); on call: ${roster.filter((r) => r.date === d && r.astreinte === "oui").map((r) => r.matricule).join(", ") || "none"}.`, [ref(F.plan, `date_prevue:${d}`), ref(F.roster, `date:${d}`)], xs.length, "count");
  }
  const rmap = new Map(roster.map((r) => [`${r.date}|${r.matricule}`, r.statut]));
  const clash = plan.filter((x) => rmap.get(`${x.date_prevue}|${x.technicien}`) && rmap.get(`${x.date_prevue}|${x.technicien}`) !== "travail");
  fact(p, `${clash.length} planned visits are assigned to a technician whom the roster marks absent that day.`, [ref(F.plan, "col:technicien"), ref(F.roster, "cols:date,matricule,statut")], clash.length, "count");
  fact(p, `Statuses: ${dist(plan, "statut")}. Types: ${dist(plan, "type")}.`, [ref(F.plan, "col:statut"), ref(F.plan, "col:type")]);
  fact(p, "Priority rules (2019 procedure): P1 loss of cooling / kitchen down → same day; P2 disruptive → 24 h; P3 everything else.", [docRef("context-en/documents/procedure_depannage_2019.md", "P1: loss of cooling"), docRef("context-en/documents/procedure_depannage_2019.md", "P2: disruptive")]);
  fact(p, "Assignment is done by eye (closest technician, brand knowledge); there is no written rule.", [docRef("context-en/entretiens/06_planificateur_idf.md", "Assignment, I do it by eye")]);
  fact(p, "Dispatchers never know when a part arrives; the warehouse tells them on Teams, or not.", [docRef("context-en/entretiens/06_planificateur_idf.md", "I never know when the part arrives")]);
  p.related = ["topic-double-bookings", "topic-technicians", "topic-blocked-jobs", "source-planned-visits", "source-roster"];
}
{
  const p = page({ slug: "topic-double-bookings", type: "topic", title: "Double bookings in the planned week", summary: "Planned visits where the same technician has two visits in the same date and slot.", tags: ["double booking", "conflict", "planning", "dispatch", "schedule"], employees: [DISP] });
  const groups = new Map<string, Record<string, string>[]>();
  for (const x of plan) groups.set(`${x.technicien}|${x.date_prevue}|${x.creneau_prevu}`, [...(groups.get(`${x.technicien}|${x.date_prevue}|${x.creneau_prevu}`) ?? []), x]);
  const dbl = [...groups.entries()].filter(([, xs]) => xs.length > 1);
  fact(p, `${dbl.length} technician/slot collisions covering ${sum(dbl.map(([, xs]) => xs.length))} planned visits (same technician, same date, same slot).`, [ref(F.plan, "cols:technicien,date_prevue,creneau_prevu", "group-by count > 1")], dbl.length, "count");
  for (const [k, xs] of dbl) {
    const [tech, d, slot] = k.split("|");
    fact(p, `${tech} on ${d} ${slot}: ${xs.map((x) => `${x.planif_id} (${x.type}, ${x.priorite}, ${x.agence}, ${x.statut})`).join(" + ")}.`, xs.map((x) => ref(F.plan, x.planif_id)));
  }
  p.related = ["topic-planning"];
}
{
  const p = page({ slug: "topic-technicians", type: "topic", title: "Technicians: headcount, levels, turnover, initials", summary: "Active technicians per site, seniority, departures, and the Lyon initials ambiguity.", tags: ["technicians", "staff", "initials", "turnover", "dispatch"], employees: [DISP] });
  for (const site of ["Gennevilliers", "Vénissieux"]) {
    const t = activeStaff.filter((s) => isTech(s) && s.site === site);
    fact(p, `${site}: ${t.length} active technical staff; levels ${count(t, (s) => s.niveau_technique || "(blank)").map(([k, n]) => `${k} ${n}`).join(", ")}; roles ${count(t, (s) => s.poste).map(([k, n]) => `${k} ${n}`).join(", ")}.`, [ref(F.staff, `service=Technique, site=${site}`)], t.length, "count");
  }
  const leftTech = staff.filter((s) => isTech(s) && s.date_sortie && s.date_sortie >= "2024-12-01");
  fact(p, `${leftTech.length} technical staff left between Dec 2024 and Dec 2026 (${leftTech.map((s) => s.matricule).join(", ")}).`, leftTech.slice(0, 6).map((s) => ref(F.staff, s.matricule, `left ${s.date_sortie}`)), leftTech.length, "count");
  const lyT = activeStaff.filter((s) => isTech(s) && s.site === "Vénissieux");
  const dupI = count(lyT, (s) => s.initiales).filter(([, n]) => n > 1);
  fact(p, `Lyon active technical staff sharing initials: ${dupI.map(([i, n]) => `${i} ×${n} (${lyT.filter((s) => s.initiales === i).map((s) => s.matricule).join("/")})`).join(", ") || "none"}.`, dupI.flatMap(([i]) => lyT.filter((s) => s.initiales === i).map((s) => ref(F.staff, s.matricule, `initiales ${i}`))), dupI.length, "count");
  const usedI = new Set(intLyon.map((v) => v.Tech).filter(Boolean));
  const lyStaff = staff.filter((s) => s.site === "Vénissieux");
  const ambig = [...usedI].filter((i) => lyStaff.filter((s) => s.initiales === i).length > 1);
  const ambigRows = intLyon.filter((v) => ambig.includes(v.Tech));
  fact(p, `${ambigRows.length} Lyon job sheets (${pct(ambigRows.length, intLyon.length)}) use initials shared by more than one Lyon employee (${ambig.join(", ")}).`, [ref(F.intLyon, "col:Tech"), ref(F.staff, "col:initiales")], ambigRows.length, "count");
  p.related = ["topic-planning", "contradiction-duplicate-initials", "contradiction-technician-turnover"];
  contradiction("duplicate-initials", "'Two pairs of technicians with the same initials' in Lyon", {
    claim: "There are two pairs of technicians with the same initials, which causes mistakes.",
    claimed_by: "Lyon scheduler (interview 07)",
    claim_sources: [docRef("context-en/entretiens/07_planificatrice_lyon.md", "two pairs of technicians")],
    finding: `HR export shows ${dupI.length} groups of active Lyon technical staff sharing initials (${dupI.map(([i, n]) => `${i} ×${n}`).join(", ")}).`,
    finding_sources: dupI.flatMap(([i]) => lyT.filter((s) => s.initiales === i).map((s) => ref(F.staff, s.matricule))),
    verdict: dupI.length === 2 ? "supported" : dupI.length > 2 ? "contradicted" : "contradicted",
  }, [DISP], ["technicians", "initials", "lyon"]);
  contradiction("technician-turnover", "'Ten technician departures in two years'", {
    claim: "Technician turnover: ten departures in two years.",
    claimed_by: "HR Director (CODIR 19 Nov 2026)",
    claim_sources: [docRef("context-en/documents/cr_codir_2026-11-19.md", "ten departures in two years")],
    finding: `${leftTech.length} technical-department staff have a date_sortie between Dec 2024 and Dec 2026 in the HR export.`,
    finding_sources: leftTech.map((s) => ref(F.staff, s.matricule)),
    verdict: Math.abs(leftTech.length - 10) <= 2 ? "supported" : "contradicted",
  }, [DISP], ["technicians", "turnover"]);
}
{
  // first visit fix + return visits
  const idfDep = intIdf.filter((v) => v.type === "depannage" && v.statut === "terminee");
  const idfFix = idfDep.filter((v) => v.resultat === "resolu");
  const lyDep = intLyon.filter((v) => v.Type === "DEP" && v.Etat === "TERMINEE");
  const lyFix = lyDep.filter((v) => v["Résultat"] === "resolu");
  const idfRet = intIdf.filter((v) => v.type === "revisite").length;
  const lyRet = intLyon.filter((v) => v.Type === "RETOUR").length;
  const idfR = idfRet / intIdf.filter((v) => v.type === "depannage").length;
  const lyR = lyRet / intLyon.filter((v) => v.Type === "DEP").length;
  const p = page({ slug: "topic-first-visit-fix", type: "topic", title: "First-visit fix rate and return visits", summary: "Share of breakdowns fixed on the first visit, and return visits per breakdown, Paris vs Lyon.", tags: ["first-visit fix", "return visits", "revisite", "repeat visits", "kit"], employees: [DISP, PARTS] });
  fact(p, `Paris: ${pct(idfFix.length, idfDep.length)} of completed breakdown visits resolved on the visit (${idfFix.length}/${idfDep.length}); outcomes ${dist(idfDep, "resultat")}.`, [ref(F.intIdf, "type=depannage, statut=terminee")], idfFix.length / idfDep.length, "ratio");
  fact(p, `Lyon: ${pct(lyFix.length, lyDep.length)} of completed DEP job sheets resolved (${lyFix.length}/${lyDep.length}); outcomes ${dist(lyDep, "Résultat")}.`, [ref(F.intLyon, "Type=DEP, Etat=TERMINEE")], lyFix.length / lyDep.length, "ratio");
  fact(p, `Return visits per breakdown visit: Paris ${idfR.toFixed(2)} (${idfRet} revisite / ${intIdf.filter((v) => v.type === "depannage").length} depannage); Lyon ${lyR.toFixed(2)} (${lyRet} RETOUR / ${intLyon.filter((v) => v.Type === "DEP").length} DEP).`, [ref(F.intIdf, "col:type"), ref(F.intLyon, "col:Type")]);
  const summer = idfDep.filter((v) => /-0[6-9]-/.test(v.date_demande));
  fact(p, `Paris June-September: ${pct(summer.filter((v) => v.resultat === "resolu").length, summer.length)} first-visit fix (n=${summer.length}).`, [ref(F.intIdf, "months 06-09")]);
  p.related = ["topic-planning", "topic-van-kit", "contradiction-first-visit-fix", "contradiction-lyon-return-visits"];
  contradiction("first-visit-fix", "First-visit fix: '80%' / '9 out of 10' / 'one in five needs a second visit'", {
    claim: "First-visit resolution about 80% (Ops Director); 9 breakdowns out of 10 fixed on first visit (Paris dispatcher); one breakdown in five needs a second visit (CODIR).",
    claimed_by: "Operations Director (interview 03), Paris scheduler (interview 06), CODIR 17 Sep 2026",
    claim_sources: [docRef("context-en/entretiens/03_directeur_operations.md", "I'd say 80%"), docRef("context-en/entretiens/06_planificateur_idf.md", "9 breakdowns out of 10"), docRef("context-en/documents/cr_codir_2026-09-17.md", "one breakdown in five")],
    finding: `Paris completed breakdown visits resolved on the visit: ${pct(idfFix.length, idfDep.length)}; Lyon: ${pct(lyFix.length, lyDep.length)}. Paris logs ${idfR.toFixed(2)} return visits per breakdown visit.`,
    finding_sources: [ref(F.intIdf, "computed"), ref(F.intLyon, "computed")],
    verdict: idfFix.length / idfDep.length >= 0.88 ? "supported" : idfFix.length / idfDep.length >= 0.75 ? "partly_supported" : "contradicted",
  }, [DISP, PARTS], ["first-visit fix"]);
  contradiction("lyon-return-visits", "Lyon: 'half as many return visits as Paris'", {
    claim: "We have half as many return visits as Paris, our guys know their customers.",
    claimed_by: "Lyon branch director (interview 15)",
    claim_sources: [docRef("context-en/entretiens/15_directeur_agence_lyon.md", "half as many return visits")],
    finding: `Return visits per breakdown visit: Lyon ${lyR.toFixed(2)} vs Paris ${idfR.toFixed(2)} (ratio ${(lyR / idfR).toFixed(2)}). Lyon resolves ${pct(lyFix.length, lyDep.length)} of breakdowns on the visit vs Paris ${pct(idfFix.length, idfDep.length)}. Lyon paper sheets may under-record returns.`,
    finding_sources: [ref(F.intIdf, "computed"), ref(F.intLyon, "computed")],
    verdict: lyR / idfR <= 0.6 ? "supported" : "contradicted",
  }, [DISP], ["return visits", "lyon"]);
}
{
  const p = page({ slug: "topic-calls", type: "topic", title: "Inbound calls: missed calls and call reasons", summary: "Aircall volumes, missed-call rate by queue and slot, and tagged reasons.", tags: ["calls", "aircall", "missed calls", "customer service", "arrival time"], employees: [DISP, TOM] });
  for (const [q, n] of count(calls, (c) => c.file)) {
    const xs = calls.filter((c) => c.file === q);
    fact(p, `Queue ${q}: ${n} calls, ${pct(xs.filter((c) => c.decroche === "non").length, n)} unanswered, median wait ${median(xs.map((c) => Number(c.attente_s) || 0))} s.`, [ref(F.calls, `file:${q}`)]);
  }
  const mon = calls.filter((c) => c.file === "SAV IDF" && new Date(c.date_heure.replace(" ", "T")).getDay() === 1 && Number(c.date_heure.slice(11, 13)) >= 8 && Number(c.date_heure.slice(11, 13)) < 10);
  const monMiss = mon.filter((c) => c.decroche === "non").length;
  fact(p, `SAV IDF Monday 08:00-10:00: ${mon.length} calls, ${pct(monMiss, mon.length)} unanswered.`, [ref(F.calls, "file=SAV IDF, Monday 08-10")], monMiss / mon.length, "ratio");
  const tagged = calls.filter((c) => c.motif);
  const suivi = tagged.filter((c) => c.motif === "suivi_intervention").length;
  fact(p, `${pct(calls.length - tagged.length, calls.length)} of calls have no reason tagged. Among tagged calls: ${count(tagged, (c) => c.motif).map(([k, n]) => `${k} ${pct(n, tagged.length)}`).join(", ")}.`, [ref(F.calls, "col:motif")]);
  p.related = ["contradiction-monday-missed-calls", "contradiction-arrival-time-calls"];
  contradiction("monday-missed-calls", "'On Mondays 8-10 we lose one call in three'", {
    claim: "On Mondays between 8 a.m. and 10 a.m., we lose one call out of three.",
    claimed_by: "Customer service manager (interview 04)",
    claim_sources: [docRef("context-en/entretiens/04_responsable_service_client.md", "lose one call out of three")],
    finding: `SAV IDF Monday 08-10: ${pct(monMiss, mon.length)} of ${mon.length} calls unanswered (all queues all hours: ${pct(calls.filter((c) => c.decroche === "non").length, calls.length)}).`,
    finding_sources: [ref(F.calls, "computed")],
    verdict: Math.abs(monMiss / mon.length - 0.33) <= 0.07 ? "supported" : "contradicted",
  }, [DISP], ["calls"]);
  contradiction("arrival-time-calls", "'Half of the calls are to find out when the technician is coming'", {
    claim: "Half of the calls are to find out when the technician is coming. The call reason, people don't fill it in.",
    claimed_by: "Customer service manager (interview 04)",
    claim_sources: [docRef("context-en/entretiens/04_responsable_service_client.md", "Half of the calls"), docRef("context-en/entretiens/04_responsable_service_client.md", "people don't fill it in")],
    finding: `${pct(calls.length - tagged.length, calls.length)} of calls have no reason; among tagged calls 'suivi_intervention' is ${pct(suivi, tagged.length)}.`,
    finding_sources: [ref(F.calls, "col:motif")],
    verdict: suivi / tagged.length >= 0.4 ? "supported" : "partly_supported",
  }, [DISP], ["calls"]);
}

// ---------- parts ----------
const KIT = new Set(read("context-en/documents/kit_vehicule_2019.md").match(/[A-Z]{4,5}-[A-Z]{3}-\d{3}/g) ?? []);
const CONSUMABLE = new Set(["FLUID", "FILTR", "JOINT", "SONDE", "THERM", "CONTA", "CONDO"]);
{
  const p = page({ slug: "topic-stock", type: "topic", title: "Warehouse stock: shortages vs reorder thresholds", summary: "Parts below reorder threshold or out of stock at Gennevilliers and Vénissieux.", tags: ["stock", "warehouse", "reorder", "shortage", "magasin"], employees: [PARTS] });
  for (const [col, site] of [["stock_gennevilliers", "Gennevilliers"], ["stock_venissieux", "Vénissieux"]]) {
    const below = magasins.filter((r) => Number(r[col]) < Number(r.seuil_reappro));
    const zero = magasins.filter((r) => Number(r[col]) === 0);
    fact(p, `${site}: ${below.length} of ${magasins.length} refs below reorder threshold, ${zero.length} at zero.`, [ref(F.magasins, `col:${col}`), ...sample(zero, 3).map((r) => ref(F.magasins, r.ref))], below.length, "count");
  }
  fact(p, `Parts used by origin: ${dist(pieces, "origine")}.`, [ref(F.pieces, "col:origine")]);
  const ordered = pieces.filter((r) => r.origine === "commande_fournisseur");
  fact(p, `Families most often ordered from a supplier (not in van or warehouse): ${count(ordered, (r) => r.ref_piece.split("-")[0]).slice(0, 8).map(([k, n]) => `${k} ${n}`).join(", ")}.`, [ref(F.pieces, "origine=commande_fournisseur")]);
  p.related = ["topic-van-kit", "topic-blocked-jobs", "topic-parts-aliases", "source-warehouse-stock"];
}
{
  const p = page({ slug: "topic-van-kit", type: "topic", title: "Van stock vs the 2019 kit", summary: "How van stock compares with the 2019 target kit, and which parts breakdowns actually need.", tags: ["van", "kit", "stock", "vehicle", "first-visit fix"], employees: [PARTS, DISP] });
  const below = vans.filter((r) => Number(r.quantite) < Number(r.quantite_cible_kit));
  const empty = vans.filter((r) => Number(r.quantite) === 0 && Number(r.quantite_cible_kit) > 0);
  fact(p, `${new Set(vans.map((r) => r.technicien)).size} vans, ${vans.length} kit lines: ${below.length} (${pct(below.length, vans.length)}) below target, ${empty.length} empty.`, [ref(F.vans, "rows:all"), docRef("context-en/documents/kit_vehicule_2019.md", "Never revised since")], below.length, "count");
  fact(p, `The 2019 kit lists ${KIT.size} references.`, [docRef("context-en/documents/kit_vehicule_2019.md", "Defined in March 2019")], KIT.size, "count");
  const ordered = pieces.filter((r) => r.origine === "commande_fournisseur");
  fact(p, `${pct(ordered.filter((r) => !KIT.has(r.ref_piece)).length, ordered.length)} of supplier-ordered parts are not in the 2019 kit.`, [ref(F.pieces, "origine=commande_fournisseur"), docRef("context-en/documents/kit_vehicule_2019.md", "Defined in March 2019")]);
  const pac = intIdf.filter((v) => v.resultat === "piece_a_commander");
  const refs = pac.map((v) => /([A-Z]{4,5}-[A-Z]{3}-\d{3})/.exec(v.compte_rendu)?.[1]).filter(Boolean) as string[];
  fact(p, `Parts named in Paris 'piece_a_commander' reports, top families: ${count(refs, (r) => r.split("-")[0]).slice(0, 8).map(([k, n]) => `${k} ${n}`).join(", ")}. Kit families: ${[...new Set([...KIT].map((r) => r.split("-")[0]))].join(", ")}.`, [ref(F.intIdf, "resultat=piece_a_commander, col:compte_rendu"), docRef("context-en/documents/kit_vehicule_2019.md", "Defined in March 2019")]);
  p.related = ["topic-stock", "topic-first-visit-fix", "document-kit-vehicule-2019"];
}
{
  const p = page({ slug: "topic-blocked-jobs", type: "topic", title: "Blocked jobs waiting for a part", summary: "Planned visits in status en_attente_piece and Paris visits waiting on a part with no return visit planned.", tags: ["blocked", "waiting part", "en_attente_piece", "parts", "return visit"], employees: [PARTS, DISP] });
  const stockOf = (r: string, site: string) => { const m = magasins.find((x) => x.ref === r); return m ? Number(site === "Gennevilliers" ? m.stock_gennevilliers : m.stock_venissieux) : null; };
  const w = plan.filter((x) => x.statut === "en_attente_piece");
  const inStock = w.filter((x) => (stockOf(x.piece_attendue, x.agence) ?? 0) > 0);
  fact(p, `${w.length} planned visits wait for a part; for ${inStock.length} of them the branch warehouse shows the part in stock now.`, [ref(F.plan, "statut=en_attente_piece"), ref(F.magasins, "rows:all")], w.length, "count");
  for (const x of w) {
    const s = stockOf(x.piece_attendue, x.agence);
    fact(p, `${x.planif_id} (${x.agence}, ${x.date_prevue} ${x.creneau_prevu}, ${x.technicien}) waits for ${x.piece_attendue} (${catByRef.get(x.piece_attendue)?.libelle ?? "not in catalogue"}); ${x.agence} warehouse stock: ${s ?? "unknown"}.`, [ref(F.plan, x.planif_id), ref(F.magasins, x.piece_attendue), ...(x.intervention_origine ? [ref(x.intervention_origine.startsWith("LY") ? F.intLyon : F.intIdf, x.intervention_origine, "origin visit")] : [])]);
  }
  const children = new Set([...intIdf.map((v) => v.intervention_origine), ...plan.map((x) => x.intervention_origine)].filter(Boolean));
  const orphan = intIdf.filter((v) => v.resultat === "piece_a_commander" && v.date_demande >= "2026-09-01" && !children.has(v.intervention_id));
  fact(p, `${orphan.length} Paris visits since 2026-09-01 ended 'piece_a_commander' with no return visit recorded or planned.`, [ref(F.intIdf, "resultat=piece_a_commander, no child visit"), ...sample(orphan, 3).map((v) => ref(F.intIdf, v.intervention_id))], orphan.length, "count");
  p.related = ["topic-stock", "topic-planning"];
}
{
  const p = page({ slug: "topic-parts-aliases", type: "topic", title: "Parts aliases: how staff name parts", summary: "Family codes, catalogue labels and the French words technicians write near each part reference.", tags: ["parts aliases", "aliases", "references", "catalogue", "naming", "glossary"], employees: [PARTS, TOM] });
  const refRe = /([A-Z]{4,5}-[A-Z]{3}-\d{3})/g;
  const texts: [string, string, string][] = [
    ...intIdf.map((v) => [F.intIdf, v.intervention_id, v.compte_rendu] as [string, string, string]),
    ...intLyon.map((v) => [F.intLyon, v["N° bon"], v.Observations] as [string, string, string]),
    ...teams.map((t) => [F.teams, String(t.id), String(t.texte)] as [string, string, string]),
  ];
  const phrases = new Map<string, Map<string, number>>();
  const mentions = new Map<string, number>();
  const unknown = new Map<string, [string, string]>();
  const STOP = ["remplac", "chang", "réf", "ref", "besoin", "hs", "défectueu", "defectueu", "pas", "piece", "pièce", "non", "dispo", "diag", "constat", "dans", "kit", "commander", "ok", "qui", "encore", "on", "en", "pour", "du", "de", "le", "la", "les", "un", "une", "a", "à", "et", "d'", "l'", "au", "dispo", "magasin", "sinon", "cde", "camion", "rupture"];
  const cleanPhrase = (seg: string) => seg.split(/\s+/).map((w) => w.replace(/^[dl]'/, "")).filter((w) => w.length > 1 && !STOP.some((st) => w === st || (st.length > 4 && w.startsWith(st)))).join(" ").trim();
  for (const [file, key, t] of texts) {
    if (!t) continue;
    for (const m of t.matchAll(refRe)) {
      const r = m[1];
      mentions.set(r, (mentions.get(r) ?? 0) + 1);
      if (!catByRef.has(r) && !unknown.has(r)) unknown.set(r, [file, key]);
      const before = t.slice(Math.max(0, (m.index ?? 0) - 50), m.index).toLowerCase();
      const seg = before.split(/[.:;,(\->]/).pop() ?? "";
      const ph = cleanPhrase(seg);
      if (ph.length >= 4 && ph.length <= 40) {
        const fam = r.split("-")[0];
        const mm = phrases.get(fam) ?? new Map<string, number>();
        mm.set(ph, (mm.get(ph) ?? 0) + 1);
        phrases.set(fam, mm);
      }
    }
  }
  const BRAND: Record<string, string> = {};
  for (const r of catalogue) BRAND[r.ref.split("-")[1]] = r.marque || "universal (no brand)";
  fact(p, `Reference format FAMILY-BRAND-NNN. Brand codes: ${Object.entries(BRAND).map(([k, v]) => `${k}=${v}`).join(", ")}.`, [ref(F.catalogue, "cols:ref,marque")]);
  for (const [fam] of count(catalogue, (r) => r.famille)) {
    const label = catalogue.find((r) => r.famille === fam)!.libelle.replace(/\s+\S+\s+\d+$/, "");
    const top = [...(phrases.get(fam) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => `"${k}"`);
    fact(p, `${fam} = ${label}${top.length ? `; staff write: ${top.join(", ")}` : ""}. ${sum(catalogue.filter((r) => r.famille === fam).map((r) => mentions.get(r.ref) ?? 0))} mentions in reports and Teams.`, [ref(F.catalogue, `famille:${fam}`), ref(F.intIdf, "col:compte_rendu", "phrases before ref"), ref(F.intLyon, "col:Observations"), ref(F.teams, "col:texte")]);
  }
  fact(p, `${unknown.size} part references appear in reports or Teams but not in the catalogue${unknown.size ? `: ${[...unknown.keys()].slice(0, 10).join(", ")}` : ""}.`, [ref(F.catalogue, "rows:all"), ...[...unknown.values()].slice(0, 3).map(([f, k]) => ref(f, k))], unknown.size, "count");
  fact(p, "Lyon job sheets are often typed in capitals without accents (for example 'PAS LA PIECE (REF) DANS LE KIT'); match case- and accent-insensitively.", [ref(F.intLyon, "col:Observations")]);
  p.related = ["topic-price-list", "topic-stock"];
}
{
  const p = page({ slug: "topic-warranties", type: "topic", title: "Manufacturer warranties: claims filed vs eligible parts", summary: "Warranty claims filed, refusals, and parts replaced on machines still under manufacturer warranty.", tags: ["warranty", "garantie", "credit note", "parts", "manufacturer"], employees: [PARTS] });
  fact(p, `${garanties.length} claims: ${dist(garanties, "statut")}; claimed ${eur(sum(garanties.map((g) => toCents(g.montant_reclame_ht) ?? 0)))} HT, credit received ${eur(sum(garanties.map((g) => toCents(g.avoir_ht) ?? 0)))} HT.`, [ref(F.garanties, "rows:all")], garanties.length, "count");
  const MONTHS: Record<string, number> = { Polarys: 24, "Glacéo": 24, Vulcane: 24, Frigonord: 12, Thermaline: 12, Inoxa: 12, Kalda: 12 };
  const eqMap = new Map(parc.map((e) => [e.equipement_id, e]));
  const visitDate = new Map<string, [string, string]>();
  for (const v of intIdf) visitDate.set(v.intervention_id, [toIsoDate(v.debut_intervention) ?? toIsoDate(v.date_demande)!, v.equipement_id]);
  for (const v of intLyon) if (v["Matériel"].startsWith("EQ-")) visitDate.set(v["N° bon"], [toIsoDate(v["Date interv"]) ?? toIsoDate(v["Date demande"]) ?? "", v["Matériel"]]);
  const claimed = new Set(garanties.map((g) => `${g.intervention_id}|${g.ref_piece}`));
  const elig = pieces.filter((r) => {
    if (CONSUMABLE.has(r.ref_piece.split("-")[0])) return false;
    const vd = visitDate.get(r.intervention_id);
    const eq = vd && eqMap.get(vd[1]);
    const part = catByRef.get(r.ref_piece);
    if (!vd || !eq || !part || !eq.date_mise_en_service || part.marque !== eq.marque) return false;
    const m = MONTHS[eq.marque];
    return !!m && daysBetween(eq.date_mise_en_service, vd[0]) <= m * 30.4;
  });
  const unclaimed = elig.filter((r) => !claimed.has(`${r.intervention_id}|${r.ref_piece}`));
  const credit = sum(unclaimed.map((r) => Math.round((toCents(catByRef.get(r.ref_piece)?.prix_achat_ht) ?? 0) * (Number(r.quantite) || 1)) + 6500));
  fact(p, `${elig.length} logged non-consumable parts were fitted on same-brand machines within the manufacturer warranty period; ${unclaimed.length} have no claim. Potential credit (buy price + €65 labour allowance): ${eur(credit)} HT.`, [ref(F.pieces, "rows:all"), ref(F.parc, "cols:marque,date_mise_en_service"), ref(F.catalogue, "col:prix_achat_ht"), docRef("context-en/documents/garanties_fabricants.md", "flat labor allowance"), docRef("context-en/documents/garanties_fabricants.md", "Not covered"), ...sample(unclaimed, 3).map((r) => ref(F.pieces, r.intervention_id, r.ref_piece))], credit, "cents");
  fact(p, "Claims must be filed within 60 days of replacing the part; after that, automatic rejection.", [docRef("context-en/documents/garanties_fabricants.md", "within 60 days")]);
  p.related = ["topic-stock", "contradiction-missed-warranties"];
  contradiction("missed-warranties", "'We miss half of the warranty claims'", {
    claim: "I feel like we miss half of them.",
    claimed_by: "Parts and warranties buyer (interview 10)",
    claim_sources: [docRef("context-en/entretiens/10_acheteuse_garanties.md", "miss half of them")],
    finding: `${elig.length} warranty-eligible part replacements found in logged data vs ${garanties.length} claims filed; ${pct(unclaimed.length, elig.length)} of eligible replacements have no claim (${eur(credit)} potential credit).`,
    finding_sources: [ref(F.pieces, "computed"), ref(F.parc, "computed"), ref(F.garanties, "rows:all")],
    verdict: unclaimed.length / Math.max(1, elig.length) > 0.6 ? "contradicted" : unclaimed.length / Math.max(1, elig.length) >= 0.4 ? "supported" : "contradicted",
  }, [PARTS], ["warranty"]);
}
{
  const p = page({ slug: "topic-refrigerant", type: "topic", title: "Refrigerant leak inspections (F-gas)", summary: "Equipment subject to leak inspections, missing charges in Lyon, overdue checks, out-of-contract opportunities.", tags: ["refrigerant", "F-gas", "leak inspection", "QHSE", "R404A", "compliance"], employees: [PARTS, TOM] });
  const GWP: Record<string, number> = { R404A: 3922, R134a: 1430, R452A: 2140, R449A: 1397, R290: 3, R744: 1 };
  const memo = "context-en/documents/memo_fluides_frigorigenes_2026.md";
  for (const site of ["Gennevilliers", "Vénissieux"]) {
    const xs = parc.filter((e) => e.agence === site && e.fluide && e.fluide in GWP);
    const miss = xs.filter((e) => !e.charge_kg);
    fact(p, `${site}: ${xs.length} machines with a listed refrigerant; ${miss.length} (${pct(miss.length, xs.length)}) have no charge recorded.`, [ref(F.parc, `agence=${site}, col:charge_kg`)], miss.length / xs.length, "ratio");
  }
  const subj = parc.filter((e) => e.charge_kg && GWP[e.fluide] && ((toNum(e.charge_kg) ?? 0) * GWP[e.fluide]) / 1000 >= 5);
  const overdue = subj.filter((e) => { const t = ((toNum(e.charge_kg) ?? 0) * GWP[e.fluide]) / 1000; const months = t >= 50 ? 6 : 12; return !e.dernier_controle_etancheite || daysBetween(e.dernier_controle_etancheite, EXPORT_DATE) > months * 30.4; });
  fact(p, `${subj.length} machines are at or above 5 t CO2e (inspection every 12 months, 6 above 50 t); ${overdue.length} have no leak check within the required interval at ${EXPORT_DATE}.`, [ref(F.parc, "cols:fluide,charge_kg,dernier_controle_etancheite"), docRef(memo, "5 tonnes CO2"), docRef(memo, "GWP (PRG) values")], overdue.length, "count");
  const ooc = subj.filter((e) => !e.contrat_id);
  fact(p, `${ooc.length} of these machines have no contract: each is a leak-inspection sale at the rate-card flat fee (Paris €145, Lyon €135). Total ${eur(sum(ooc.map((e) => (e.agence === "Vénissieux" ? 13500 : 14500))))} HT/year.`, [ref(F.parc, "no contrat_id, >=5 t CO2e"), docRef("context-en/documents/grille_tarifaire_2026.md", "leak inspection"), docRef("context-en/entretiens/14_responsable_qhse.md", "We never offer it")], ooc.length, "count");
  p.related = ["contradiction-lyon-missing-charges"];
  const ly = parc.filter((e) => e.agence === "Vénissieux" && e.fluide && e.fluide in GWP);
  const lyMiss = ly.filter((e) => !e.charge_kg).length;
  contradiction("lyon-missing-charges", "'A third of Lyon charges are not filled in'", {
    claim: "In Lyon, a third of the charges are not filled in.",
    claimed_by: "QHSE manager (interview 14)",
    claim_sources: [docRef("context-en/entretiens/14_responsable_qhse.md", "a third of the charges")],
    finding: `${pct(lyMiss, ly.length)} of Lyon machines with a refrigerant have no charge_kg (${lyMiss}/${ly.length}).`,
    finding_sources: [ref(F.parc, "agence=Vénissieux, col:charge_kg")],
    verdict: Math.abs(lyMiss / ly.length - 0.33) <= 0.08 ? "supported" : "partly_supported",
  }, [PARTS], ["refrigerant", "lyon"]);
}
{
  // customers & duplicates
  const p = page({ slug: "topic-customers", type: "topic", title: "Customers and duplicate accounts", summary: "Customer counts per CRM, segments, chains, and duplicates by SIRET within and across branches.", tags: ["customers", "duplicates", "SIRET", "CRM", "chains"], employees: [TOM, BILL] });
  const norm = (s: string) => s.replace(/\s/g, "");
  const idfS = count(cliIdf.filter((c) => c.siret), (c) => norm(c.siret)).filter(([, n]) => n > 1);
  const lyS = new Set(cliLyon.map((c) => norm(c.Siret)).filter(Boolean));
  const cross = new Set(cliIdf.map((c) => norm(c.siret)).filter((s) => s && lyS.has(s)));
  fact(p, `Paris CRM: ${cliIdf.length} records, segments ${dist(cliIdf, "segment", 6)}; ${cliIdf.filter((c) => c.enseigne_groupe).length} belong to a chain.`, [ref(F.cliIdf, "rows:all")]);
  fact(p, `${idfS.length} SIRETs appear on more than one Paris record (${sum(idfS.map(([, n]) => n))} records).`, [ref(F.cliIdf, "col:siret", "normalised, group-by > 1")], idfS.length, "count");
  fact(p, `${cross.size} SIRETs exist in both the Paris and Lyon CRMs.`, [ref(F.cliIdf, "col:siret"), ref(F.cliLyon, "col:Siret")], cross.size, "count");
  p.related = ["source-crm-paris", "source-crm-lyon", "contradiction-duplicate-customers"];
  contradiction("duplicate-customers", "'The same customers exist twice, sometimes three times'", {
    claim: "The same customers exist twice, sometimes three times; Paris creates duplicates of Lyon customers.",
    claimed_by: "CFO (interview 02), Lyon branch director (interview 15)",
    claim_sources: [docRef("context-en/entretiens/02_daf.md", "exist twice"), docRef("context-en/entretiens/15_directeur_agence_lyon.md", "duplicates of our customers")],
    finding: `${idfS.length} SIRETs repeat within the Paris CRM and ${cross.size} SIRETs appear in both CRMs.`,
    finding_sources: [ref(F.cliIdf, "col:siret"), ref(F.cliLyon, "col:Siret")],
    verdict: idfS.length + cross.size > 0 ? "supported" : "contradicted",
  }, [TOM, BILL], ["customers", "duplicates"]);
}
contradiction("lyon-profitability", "'Lyon is more profitable than Paris'", {
  claim: "Lyon is more profitable than Paris for the same headcount, and we don't even have the app.",
  claimed_by: "Lyon branch director (interview 15, CODIR 17 Sep 2026)",
  claim_sources: [docRef("context-en/entretiens/15_directeur_agence_lyon.md", "more profitable than Paris"), docRef("context-en/documents/cr_codir_2026-09-17.md", "more profitable than Paris")],
  finding: "No cost data by branch exists in the exports (CFO: no cost accounting by branch). Revenue per technician can be compared on the branch pages; profit cannot.",
  finding_sources: [docRef("context-en/entretiens/02_daf.md", "cost accounting by branch"), docRef(comptes, "no cost accounting by branch")],
  verdict: "not_measurable",
}, [], ["lyon", "profitability"]);

// ---------- employee knowledge pages ----------
const EMP: { id: string; name: string; role: string; focus: string }[] = [
  { id: TOM, name: "Tom", role: "Repair quotes", focus: "quotes, rates, price list, quote delays, lost quote requests" },
  { id: BILL, name: "Billing chaser", role: "Billing", focus: "invoices, contracts, unbilled work, overdue receivables" },
  { id: DISP, name: "Dispatch", role: "Dispatch", focus: "planning, technicians, double bookings, first-visit fix, calls" },
  { id: PARTS, name: "Parts coordinator", role: "Parts", focus: "stock, van kit, parts aliases, blocked jobs, warranties" },
];
for (const e of EMP) {
  const mine = [...pages.values()].filter((p) => p.employees.includes(e.id));
  const topics = mine.filter((p) => p.type === "topic" || p.type === "contradiction");
  const p = page({ slug: `employee-${e.id}`, type: "employee", title: `What ${e.name} knows`, summary: `${e.name} (${e.role}) knows ${mine.length} wiki pages: ${e.focus}.`, tags: ["employee", e.id, e.name, e.role], employees: [e.id] });
  for (const t of topics) {
    const head = t.facts[0];
    fact(p, `${t.title}: ${t.type === "contradiction" ? t.contradiction!.finding : head.text}`, head.sources.slice(0, 4));
  }
  p.related = mine.map((x) => x.slug);
}

// ---------- write ----------
const index: WikiIndex = { version: 1, built_at: new Date().toISOString(), export_date: EXPORT_DATE, pages: [...pages.values()] };
// privacy guard: no email addresses except shared company inboxes, no phone numbers
const json = JSON.stringify(index);
const emails = (json.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).filter((m) => !/@brevane-fc\.fr$/.test(m) || !/^(sav|sav-lyon|devis|compta|achats|contrats|direction)@/.test(m));
const phones = json.match(/\b0\d(?: \d\d){4}\b/g) ?? [];
if (emails.length || phones.length) throw new Error(`privacy guard: ${emails.slice(0, 3).join(",")} ${phones.slice(0, 3).join(",")}`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, json);
const byType = count(index.pages, (p) => p.type);
console.log(`wrote ${OUT}: ${index.pages.length} pages, ${sum(index.pages.map((p) => p.facts.length))} facts, ${(json.length / 1024).toFixed(0)} KB`);
console.log(byType.map(([k, n]) => `${k}=${n}`).join(" "));
