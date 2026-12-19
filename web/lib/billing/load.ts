// Server-only loader. Reads the raw exports from data/ once per process.
// The integrator can swap this for the foundation loader: analyzeBilling(normalize(rawTables)).
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./parse";
import { FILES, normalize, type Normalized, type RawTables } from "./rows";
import { analyzeBilling, type BillingAnalysis } from "./detect";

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
    cached = { n, a: analyzeBilling(n) };
  }
  return cached;
}
export function getBillingAnalysis(): BillingAnalysis {
  return getBilling().a;
}
