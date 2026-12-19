// Node-only loader: reads the raw export files once per process and caches the derived evidence.
// The integrator can replace this with the foundation loader (web/lib/data/**) and call buildProfiles directly.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./csv";
import { buildProfiles, parseCatalogue, parseRateCard, type TomData } from "./evidence";
import { buildBases, buildReplacements, buildRoster } from "./understand";

export function findDataDir(): string {
  const candidates = [
    process.env.KAOLY_DATA_DIR,
    path.resolve(process.cwd(), "data"),
    path.resolve(process.cwd(), "../data"),
    typeof __dirname === "string" ? path.resolve(__dirname, "../../../data") : undefined,
  ].filter(Boolean) as string[];
  for (const c of candidates) if (existsSync(path.join(c, "SCHEMA.json")) && existsSync(path.join(c, "commerce"))) return c;
  throw new Error(`raw data folder not found (tried ${candidates.join(", ")}); set KAOLY_DATA_DIR`);
}

let cached: TomData | null = null;

export function loadTomData(dataDir = findDataDir()): TomData {
  if (cached) return cached;
  const read = (f: string) => readFileSync(path.join(dataDir, f), "utf8");
  const catalogue = parseCatalogue(parseCsv(read("stock/catalogue_pieces.csv")));
  const interventions = parseCsv(read("interventions/interventions_idf.csv"));
  const parc = parseCsv(read("parc/parc_equipements.csv"));
  const pieces = parseCsv(read("interventions/pieces_utilisees.csv"));
  const salaries = parseCsv(read("rh/salaries.csv"));
  const quotes = parseCsv(read("commerce/devis.csv"));
  cached = {
    rates: parseRateCard(read("documents/grille_tarifaire_2026.md")),
    catalogue,
    profiles: buildProfiles({
interventions, parc, pieces, catalogue, salaries }),
    quotes,
    bases: buildBases({ interventions, parc, pieces, catalogue }),
    replacements: buildReplacements(quotes),
    roster: buildRoster(salaries),
  };
  return cached;
}
