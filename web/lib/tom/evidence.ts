// Data-backed evidence for Tom's quotes. Every number here comes from raw export rows, with SourceRefs.
// Pure functions take parsed rows, so the integrator can feed rows from the foundation loader instead.
import type { Branch, SourceRef } from "../contract";
import { eurosToCents, median, type Row } from "./csv";

export const RATE_FILE = "documents/grille_tarifaire_2026.md";

export interface Rate {
  label: string;
  cents: number;
  source: SourceRef;
}
export interface RateCard {
  travel: Record<Branch, Rate>;
  labour_per_hour: Record<Branch, Rate>;
  leak_check: Record<Branch, Rate>;
}

/** Parse the 2026 rate card markdown table (French original). Throws if a required row is missing. */
export function parseRateCard(markdown: string): RateCard {
  const rows = markdown
    .split("\n")
    .filter((l) => l.trim().startsWith("|") && !/^\|\s*-/.test(l.trim()))
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
  const find = (re: RegExp): Record<Branch, Rate> => {
    const r = rows.find((cells) => re.test(cells[0]));
    if (!r) throw new Error(`rate card row not found: ${re}`);
    const cents = (cell: string) => {
      const m = cell.match(/([\d\s,.]+)\s*€/);
      const v = m ? eurosToCents(m[1]) : null;
      if (v == null) throw new Error(`rate card value not parseable: ${cell}`);
      return v;
    };
    return {
      paris: { label: r[0], cents: cents(r[1]), source: { file: RATE_FILE, key: `${r[0]} | Île-de-France`, note: r[1] } },
      lyon: { label: r[0], cents: cents(r[2]), source: { file: RATE_FILE, key: `${r[0]} | Lyon`, note: r[2] } },
    };
  };
  return {
    travel: find(/^D[ée]placement/i),
    labour_per_hour: find(/^Main-d/i),
    leak_check: find(/tanch/i),
  };
}

export interface CatalogueItem {
  ref: string;
  label: string;
  family: string;
  sale_cents: number;
}
export function parseCatalogue(rows: Row[]): Map<string, CatalogueItem> {
  const out = new Map<string, CatalogueItem>();
  for (const r of rows) {
    const cents = eurosToCents(r.prix_vente_ht);
    if (!r.ref || cents == null) continue;
    out.set(r.ref, { ref: r.ref, label: r.libelle, family: r.famille, sale_cents: cents });
  }
  return out;
}

export interface Technician {
  id: string; // "human:paris:E058"
  matricule: string;
  first_name: string;
  role: string;
}

export interface EquipmentProfile {
  equipment_type: string;
  /** Completed Paris breakdown visits on this machine type (denominator for everything below). */
  sample_visits: number;
  median_onsite_min: number;
  /** Billable labour hours: per half-hour started, one hour minimum (rate card rule). */
  labour_hours: number;
  top_family: string | null;
  top_family_rows: number;
  parts_rows: number;
  top_ref: string | null;
  top_ref_rows: number;
  top_technician: Technician | null;
  top_technician_visits: number;
  sources: SourceRef[];
}

/** Billable hours from minutes: per half-hour started, one hour minimum. */
export function billableHours(minutes: number): number {
  return Math.max(1, Math.ceil(minutes / 30) / 2);
}

function topOf(counter: Map<string, number>): [string, number] | null {
  let best: [string, number] | null = null;
  for (const [k, v] of counter) if (!best || v > best[1] || (v === best[1] && k < best[0])) best = [k, v];
  return best;
}
const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

/**
 * One pass over Paris visits: per machine type, completed breakdown visits ("depannage", "terminee"),
 * median on-site minutes, most used part family and ref, and the active technician with most such visits.
 */
export function buildProfiles(input: {
  interventions: Row[]; // interventions/interventions_idf.csv
  parc: Row[]; // parc/parc_equipements.csv
  pieces: Row[]; // interventions/pieces_utilisees.csv
  catalogue: Map<string, CatalogueItem>;
  salaries: Row[]; // rh/salaries.csv
}): Map<string, EquipmentProfile> {
  const typeByEq = new Map<string, string>();
  for (const p of input.parc) typeByEq.set(p.equipement_id, p.type);
  const active = new Map<string, Row>();
  for (const s of input.salaries) if (!s.date_sortie && /^Technicien/i.test(s.poste)) active.set(s.matricule, s);

  const byType = new Map<string, { minutes: number[]; visitIds: Set<string>; techs: Map<string, number>; firstKey: string }>();
  for (const r of input.interventions) {
    if (r.type !== "depannage" || r.statut !== "terminee") continue;
    const t = typeByEq.get(r.equipement_id);
    if (!t) continue;
    const min = Number(r.duree_sur_site_min);
    if (!Number.isFinite(min)) continue;
    let agg = byType.get(t);
    if (!agg) byType.set(t, (agg = { minutes: [], visitIds: new Set(), techs: new Map(), firstKey: r.intervention_id }));
    agg.minutes.push(min);
    agg.visitIds.add(r.intervention_id);
    if (active.has(r.technicien)) bump(agg.techs, r.technicien);
  }
  const visitType = new Map<string, string>();
  for (const [t, agg] of byType) for (const id of agg.visitIds) visitType.set(id, t);
  const fam = new Map<string, Map<string, number>>();
  const refs = new Map<string, Map<string, number>>();
  const partRows = new Map<string, number>();
  for (const p of input.pieces) {
    const t = visitType.get(p.intervention_id);
    const item = input.catalogue.get(p.ref_piece);
    if (!t || !item) continue;
    partRows.set(t, (partRows.get(t) ?? 0) + 1);
    if (!fam.has(t)) fam.set(t, new Map());
    bump(fam.get(t)!, item.family);
    if (!refs.has(t)) refs.set(t, new Map());
    bump(refs.get(t)!, item.ref);
  }

  const out = new Map<string, EquipmentProfile>();
  for (const [t, agg] of byType) {
    const med = median(agg.minutes)!;
    const topFam = topOf(fam.get(t) ?? new Map());
    const famRefs = new Map<string, number>();
    for (const [ref, n] of refs.get(t) ?? []) if (topFam && input.catalogue.get(ref)?.family === topFam[0]) famRefs.set(ref, n);
    const topRef = topOf(famRefs);
    const topTech = topOf(agg.techs);
    const s = topTech ? active.get(topTech[0])! : null;
    out.set(t, {
      equipment_type: t,
      sample_visits: agg.minutes.length,
      median_onsite_min: med,
      labour_hours: billableHours(med),
      top_family: topFam?.[0] ?? null,
      top_family_rows: topFam?.[1] ?? 0,
      parts_rows: partRows.get(t) ?? 0,
      top_ref: topRef?.[0] ?? null,
      top_ref_rows: topRef?.[1] ?? 0,
      top_technician: s
        ? { id: `human:paris:${s.matricule}`, matricule: s.matricule, first_name: s.prenom, role: s.poste }
        : null,
      top_technician_visits: topTech?.[1] ?? 0,
      sources: [
        {
          file: "interventions/interventions_idf.csv",
          key: `type=depannage,statut=terminee,machine=${t}`,
          note: `${agg.minutes.length} visits joined to parc/parc_equipements.csv on equipement_id; median duree_sur_site_min=${med}`,
        },
        {
          file: "interventions/pieces_utilisees.csv",
          key: `visits above, famille=${topFam?.[0] ?? "none"}`,
          note: `${topFam?.[1] ?? 0} of ${partRows.get(t) ?? 0} part rows; top ref ${topRef?.[0] ?? "none"} (${topRef?.[1] ?? 0} rows)`,
        },
      ],
    });
  }
  return out;
}

/** Machine type keywords (French and English). First match wins; order is most specific first. */
const MACHINE_KEYWORDS: [RegExp, string][] = [
  [/(cong[ée]l|n[ée]gativ|freezer|cf ?neg|surg[ée]l)/i, "Chambre froide négative"],
  [/(chambre froide|cold ?room|cf pos)/i, "Chambre froide positive"],
  [/(vitrine|display)/i, "Vitrine réfrigérée"],
  [/(gla[çc]on|ice ?machine|ice maker)/i, "Machine à glaçons"],
  [/(lave[- ]vaisselle|dishwasher)/i, "Lave-vaisselle à capot"],
  [/(saladette|prep table)/i, "Saladette / table réfrigérée"],
  [/(cellule|blast chill)/i, "Cellule de refroidissement"],
  [/(four|oven)/i, "Four mixte"],
  [/(hotte|hood|extract)/i, "Hotte d'extraction"],
  [/(armoire|fridge|frigo|r[ée]frig)/i, "Armoire réfrigérée"],
];
export function detectMachineType(text: string): string | null {
  for (const [re, t] of MACHINE_KEYWORDS) if (re.test(text)) return t;
  return null;
}
export function detectBranch(text: string): Branch {
  return /\blyon|v[ée]nissieux|villeurbanne\b/i.test(text) ? "lyon" : "paris";
}

export interface TomData {
  rates: RateCard;
  catalogue: Map<string, CatalogueItem>;
  profiles: Map<string, EquipmentProfile>;
  /** commerce/devis.csv rows for historical replay. */
  quotes: Row[];
}
