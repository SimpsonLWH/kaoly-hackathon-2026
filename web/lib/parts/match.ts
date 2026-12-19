// Parts coordinator logic: find jobs awaiting parts and join them to stock.
// Pure functions over raw rows. Every claim carries SourceRefs to the raw files.
import type { Branch, SourceRef } from "../contract";
import { parseNumber, type Row } from "./csv";

export const FILES = {
  planned: "interventions/interventions_planifiees.csv",
  catalogue: "stock/catalogue_pieces.csv",
  warehouse: "stock/stock_magasins.csv",
  vans: "stock/stock_vehicules.csv",
  roster: "rh/planning_techniciens.csv",
  staff: "rh/salaries.csv",
} as const;

export const AWAITING_STATUS = "en_attente_piece";

/** Planned-export site -> branch and warehouse stock column. */
export const SITES: Record<string, { branch: Branch; column: string }> = {
  gennevilliers: { branch: "paris", column: "stock_gennevilliers" },
  venissieux: { branch: "lyon", column: "stock_venissieux" },
};

export function siteKey(agence: string): string {
  return agence
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Alias normalisation for part references. The data has no alias table:
 * all 571 refs are identical across catalogue, warehouse, van stock and used parts.
 * We still normalise case, unicode dashes, spaces and underscores so hand-typed refs match.
 */
export function normalizeRef(ref: string): string {
  return ref
    .normalize("NFKC")
    .trim()
    .toUpperCase()
    .replace(/[‐-―−_\s]+/g, "-")
    .replace(/-+/g, "-");
}

export interface AwaitingJob {
  planif_id: string;
  date: string;
  slot: string;
  agence: string;
  branch: Branch | null;
  technician_id: string;
  priority: string;
  part_ref: string; // as written in the export
  part_key: string; // normalised
  origin_intervention: string;
  client_ref: string;
  source: SourceRef;
}

export function detectAwaitingParts(planned: Row[]): AwaitingJob[] {
  return planned
    .filter((r) => r.statut === AWAITING_STATUS)
    .map((r) => ({
      planif_id: r.planif_id,
      date: r.date_prevue,
      slot: r.creneau_prevu,
      agence: r.agence,
      branch: SITES[siteKey(r.agence)]?.branch ?? null,
      technician_id: r.technicien,
      priority: r.priorite,
      part_ref: r.piece_attendue,
      part_key: normalizeRef(r.piece_attendue ?? ""),
      origin_intervention: r.intervention_origine,
      client_ref: r.client_ref,
      source: { file: FILES.planned, key: r.planif_id, note: `statut=${AWAITING_STATUS}` },
    }))
    .sort(byDateSlotId);
}

function byDateSlotId(a: AwaitingJob, b: AwaitingJob): number {
  return a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot) || a.planif_id.localeCompare(b.planif_id);
}

/**
 * in_branch_stock: exact ref (after normalisation) in the job's own branch warehouse,
 *   and the warehouse quantity covers this job after earlier jobs took their share.
 * candidate_needs_verification: some stock exists but the evidence is weaker
 *   (other branch, technician van, or quantity already taken by earlier jobs).
 * no_stock_found: no stock row with quantity > 0.
 */
export type MatchStatus = "in_branch_stock" | "candidate_needs_verification" | "no_stock_found";

export interface StockMatch {
  job: AwaitingJob;
  status: MatchStatus;
  label: string; // plain English, safe to display
  part_label: string | null;
  warehouse_qty: number | null; // own branch warehouse
  demand_before: number; // units claimed by earlier jobs for the same ref and site
  other_branch_qty: number | null;
  van_qty: number | null; // assigned technician's van
  sources: SourceRef[];
}

export interface StockTables {
  catalogue: Row[];
  warehouse: Row[];
  vans: Row[];
}

export function joinToStock(jobs: AwaitingJob[], t: StockTables): StockMatch[] {
  const cat = new Map(t.catalogue.map((r) => [normalizeRef(r.ref), r]));
  const wh = new Map(t.warehouse.map((r) => [normalizeRef(r.ref), r]));
  const van = new Map(t.vans.map((r) => [`${r.technicien}|${normalizeRef(r.ref)}`, r]));
  const claimed = new Map<string, number>();

  return [...jobs].sort(byDateSlotId).map((job) => {
    const sources: SourceRef[] = [job.source];
    const site = SITES[siteKey(job.agence)];
    const catRow = cat.get(job.part_key);
    if (catRow) sources.push({ file: FILES.catalogue, key: catRow.ref });
    const whRow = wh.get(job.part_key);
    const ownQty = whRow && site ? parseNumber(whRow[site.column]) : null;
    const otherCol = site ? Object.values(SITES).find((s) => s.column !== site.column)?.column : undefined;
    const otherQty = whRow && otherCol ? parseNumber(whRow[otherCol]) : null;
    if (whRow) sources.push({ file: FILES.warehouse, key: whRow.ref, note: site ? `${site.column}=${whRow[site.column]}` : undefined });
    const vanRow = van.get(`${job.technician_id}|${job.part_key}`);
    const vanQty = vanRow ? parseNumber(vanRow.quantite) : null;
    if (vanRow && (vanQty ?? 0) > 0) sources.push({ file: FILES.vans, key: `${vanRow.technicien}|${vanRow.ref}`, note: `quantite=${vanRow.quantite}` });

    const claimKey = `${site?.column}|${job.part_key}`;
    const before = claimed.get(claimKey) ?? 0;
    let status: MatchStatus = "no_stock_found";
    let label = `No stock row with quantity above 0 for ${job.part_ref}.`;
    if (ownQty != null && ownQty - before >= 1) {
      status = "in_branch_stock";
      claimed.set(claimKey, before + 1);
      label = `Stock record shows ${ownQty} x ${job.part_ref} at ${job.agence} warehouse` +
        (before ? ` (${before} already allocated to earlier jobs)` : "") +
        ". Check the shelf before pickup.";
    } else if ((ownQty ?? 0) > 0) {
      status = "candidate_needs_verification";
      label = `Warehouse quantity ${ownQty} is already allocated to ${before} earlier job(s). Candidate, needs verification.`;
    } else if ((vanQty ?? 0) > 0) {
      status = "candidate_needs_verification";
      label = `Technician ${job.technician_id} van stock lists ${vanQty} x ${job.part_ref} (Nov 2026 van snapshot). Candidate, needs verification.`;
    } else if ((otherQty ?? 0) > 0) {
      status = "candidate_needs_verification";
      label = `Other branch warehouse lists ${otherQty} x ${job.part_ref}. Transfer candidate, needs verification.`;
    }
    return {
      job,
      status,
      label,
      part_label: catRow?.libelle ?? null,
      warehouse_qty: ownQty,
      demand_before: before,
      other_branch_qty: otherQty,
      van_qty: vanQty,
      sources,
    };
  });
}

export interface PartsSummary {
  awaiting_count: number;
  in_branch_stock_count: number;
  candidate_count: number;
  no_stock_count: number;
  window: { from: string; to: string } | null;
  method: string;
  caveat: string;
  sources: SourceRef[];
  matches: StockMatch[];
}

export function summarize(planned: Row[], t: StockTables): PartsSummary {
  const jobs = detectAwaitingParts(planned);
  const matches = joinToStock(jobs, t);
  const dates = planned.map((r) => r.date_prevue).filter(Boolean).sort();
  const n = (s: MatchStatus) => matches.filter((m) => m.status === s).length;
  return {
    awaiting_count: jobs.length,
    in_branch_stock_count: n("in_branch_stock"),
    candidate_count: n("candidate_needs_verification"),
    no_stock_count: n("no_stock_found"),
    window: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
    method:
      `Filter ${FILES.planned} on statut=${AWAITING_STATUS}; join piece_attendue (normalised ref) to ${FILES.warehouse} ` +
      `on the job's site column (Gennevilliers->stock_gennevilliers, Vénissieux->stock_venissieux); allocate quantity to jobs in date/slot order.`,
    caveat:
      "Warehouse and van files have no snapshot timestamp aligned with the 1-5 Dec planning export. A stock record is not a physical check. No inventory movement or supplier order is made.",
    sources: [
      { file: FILES.planned, key: "*", note: `statut=${AWAITING_STATUS}` },
      { file: FILES.warehouse, key: "*" },
    ],
    matches,
  };
}
