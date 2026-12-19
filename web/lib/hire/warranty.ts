// Missed manufacturer warranty claims, from raw rows. A part counts when it is not a consumable, it matches the brand of
// the machine it went into, and the job falls inside that brand's warranty after the machine was put into service.
// Only Paris jobs carry an equipment id, so Lyon jobs cannot be matched and are left out.
import { readFileSync } from "node:fs";
import path from "node:path";
import { dataDir } from "../billing/load";
import { parseCsv } from "../evidence/parse";
import type { SourceRef } from "../contract";

export const WARRANTY_AS_OF = "2026-12-01"; // export date
export const CLAIM_WINDOW_DAYS = 60; // claims after 60 days are refused (garanties_fabricants.md)
export const LABOUR_CREDIT_CENTS = 6500; // manufacturer pays a €65 HT labour allowance per claim

/** Months of parts warranty per brand (documents/garanties_fabricants.md). */
export const WARRANTY_MONTHS: Record<string, number> = {
  Polarys: 24, "Glacéo": 24, Vulcane: 24, Frigonord: 12, Thermaline: 12, Inoxa: 12, Kalda: 12,
};
/** Consumables are not covered. */
const CONSUMABLE = new Set(["FLUID", "FILTR", "JOINT", "SONDE", "THERM", "CONTA", "CONDO"]);

export interface MissedClaim {
  intervention_id: string;
  ref: string;
  family: string;
  brand: string;
  job_date: string;
  credit_cents: number;
  days_left: number; // days left in the 60-day claim window at the export date (negative = too late)
}

export interface WarrantyGap {
  eligible: number;
  unclaimed: number;
  credit_cents: number;
  missed: MissedClaim[];
  sources: SourceRef[];
  method: string;
}

const days = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const addMonths = (iso: string, m: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + m);
  return d.toISOString().slice(0, 10);
};

let cached: WarrantyGap | null = null;

export function warrantyGap(dir = dataDir()): WarrantyGap {
  if (cached) return cached;
  const read = (rel: string) => parseCsv(readFileSync(path.join(dir, rel), "utf8"), ",");
  const parc = new Map(read("parc/parc_equipements.csv").map((r) => [r.equipement_id, r]));
  const jobs = new Map(read("interventions/interventions_idf.csv").map((r) => [r.intervention_id, r]));
  const cat = new Map(read("stock/catalogue_pieces.csv").map((r) => [r.ref, r]));
  const claimed = new Set(read("stock/garanties_constructeur.csv").map((r) => r.intervention_id));
  const eligible: MissedClaim[] = [];
  const claimedFlag: boolean[] = [];
  for (const p of read("interventions/pieces_utilisees.csv")) {
    const j = jobs.get(p.intervention_id);
    const e = j && parc.get(j.equipement_id);
    const c = cat.get(p.ref_piece);
    if (!j || !e || !c || CONSUMABLE.has(c.famille) || c.marque !== e.marque || !e.date_mise_en_service) continue;
    const months = WARRANTY_MONTHS[e.marque];
    const jobDate = (j.debut_intervention || j.date_demande).slice(0, 10);
    if (!months || !jobDate || jobDate > addMonths(e.date_mise_en_service, months)) continue;
    const qty = Number.parseInt(p.quantite || "1", 10) || 1;
    const buy = Math.round(Number.parseFloat(c.prix_achat_ht || "0") * 100);
    eligible.push({
      intervention_id: p.intervention_id, ref: p.ref_piece, family: c.famille, brand: e.marque, job_date: jobDate,
      credit_cents: buy * qty + LABOUR_CREDIT_CENTS, days_left: CLAIM_WINDOW_DAYS - days(jobDate, WARRANTY_AS_OF),
    });
    claimedFlag.push(claimed.has(p.intervention_id));
  }
  const missed = eligible.filter((_, i) => !claimedFlag[i]);
  cached = {
    eligible: eligible.length,
    unclaimed: missed.length,
    credit_cents: missed.reduce((a, m) => a + m.credit_cents, 0),
    missed,
    sources: missed.slice(0, 20).map((m) => ({ file: "interventions/pieces_utilisees.csv", key: `${m.intervention_id} ${m.ref}` })),
    method:
      "Paris jobs (interventions_idf) joined to the machine (parc_equipements) and the part catalogue. Non-consumable part of the machine's brand, " +
      "fitted within the brand's warranty months after service start (garanties_fabricants.md). No claim = job id absent from garanties_constructeur.csv. " +
      "Credit = buy price x quantity + €65 labour allowance, excl. VAT. Lyon jobs have no equipment id and are left out.",
  };
  return cached;
}

/** Missed claims still inside the 60-day window at the export date, soonest deadline first. */
export const fileable = (g: WarrantyGap) =>
  g.missed.filter((m) => m.days_left >= 0).sort((a, b) => a.days_left - b.days_left || b.credit_cents - a.credit_cents);
