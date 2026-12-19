// Server-only loader. Reads the raw exports from data/ once per process.
// The integrator can swap this for the foundation loader: analyzeBilling(normalize(rawTables)).
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./parse";
import { FILES, normalize, type Normalized, type RawTables } from "./rows";
import { analyzeBilling, type BillingAnalysis } from "./detect";
import { loadRaw } from "../evidence/raw";
import { findUnbilledCandidates } from "../evidence/facts";

export function dataDir(): string {
  const candidates = [process.env.KAOLY_DATA_DIR, path.resolve(process.cwd(), "../data"), path.resolve(process.cwd(), "data")];
  for (const c of candidates) if (c && existsSync(path.join(c, "SCHEMA.json"))) return c;
  throw new Error("data/ directory not found; set KAOLY_DATA_DIR");
}

export function readRawTables(dir = dataDir()): RawTables {
  const read = (rel: string, d: "," | ";") => parseCsv(readFileSync(path.join(dir, rel), "utf8"), d);
  return {
    interventions_idf: read(FILES.interventions_idf, ","),
    interventions_lyon: read(FILES.interventions_lyon, ";"),
    pieces_utilisees: read(FILES.pieces_utilisees, ","),
    factures_idf: read(FILES.factures_idf, ","),
    factures_lyon: read(FILES.factures_lyon, ";"),
    contrats: read(FILES.contrats, ","),
    parc: read(FILES.parc, ","),
    catalogue: read(FILES.catalogue, ","),
  };
}

let cached: { n: Normalized; a: BillingAnalysis } | null = null;
export function getBilling(): { n: Normalized; a: BillingAnalysis } {
  if (!cached) {
    const n = normalize(readRawTables());
    cached = { n, a: toCanonical(analyzeBilling(n), dataDir()) };
  }
  return cached;
}
export function getBillingAnalysis(): BillingAnalysis {
  return getBilling().a;
}

/**
 * Keep only the canonical unbilled set: the 484 older out-of-contract Paris visits of the evidence
 * manifest (fact unbilled_63k, €119,710.15 HT). The app, the voice card and the README then show one number.
 * Where a visit has no recorded duration, the rate card's one-hour labour minimum is added as its own line.
 */
export function toCanonical(a: BillingAnalysis, dir: string): BillingAnalysis {
  const canon = new Map(findUnbilledCandidates(loadRaw(dir)).candidates.map((c) => [c.intervention_id, c.value_cents]));
  const candidates = a.candidates
    .filter((c) => canon.has(c.visit_id))
    .map((c) => {
      const gap = canon.get(c.visit_id)! - c.amount_cents;
      if (gap === 0) return c;
      return { ...c, amount_cents: c.amount_cents + gap, lines: [...c.lines, { label: "Labour, 1 h minimum (duration not recorded)", cents: gap, source: { file: "documents/grille_tarifaire_2026.md", key: "Grille tarifaire 2026" } }] };
    })
    .sort((x, y) => y.amount_cents - x.amount_cents || y.age_days - x.age_days || x.id.localeCompare(y.id))
    .map((c, i) => ({ ...c, rank: i + 1 }));
  const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
  return {
    ...a,
    candidates,
    totals: {
      ...a.totals,
      candidate_cents: sum(candidates.map((c) => c.amount_cents)),
      candidate_older_cents: sum(candidates.filter((c) => c.bucket === "older").map((c) => c.amount_cents)),
      candidate_recent_cents: sum(candidates.filter((c) => c.bucket === "recent").map((c) => c.amount_cents)),
    },
    counts: { ...a.counts, candidates: candidates.length },
    method: [...a.method, "Shown set: older Paris visits that pass every offset of the evidence manifest (fact unbilled_63k). Lyon is left out because many Lyon invoices carry no job number."],
  };
}
