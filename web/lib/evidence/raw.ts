// Raw-file access for the evidence layer. Node only (scripts and build steps).
// The integrator can replace loadRaw() with the foundation loader: every fact function takes RawData rows.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv, type Row } from "./parse";

export interface RawData {
  devis: Row[];
  facturesIdf: Row[];
  facturesLyon: Row[];
  interventionsIdf: Row[];
  interventionsLyon: Row[];
  planifiees: Row[];
  stockMagasins: Row[];
  stockVehicules: Row[];
  parc: Row[];
  contrats: Row[];
  pieces: Row[];
  catalogue: Row[];
}

export const RAW_FILES: Record<keyof RawData, { path: string; delimiter: string }> = {
  devis: { path: "commerce/devis.csv", delimiter: "," },
  facturesIdf: { path: "finance/factures_idf_sage.csv", delimiter: "," },
  facturesLyon: { path: "finance/factures_lyon_ebp.csv", delimiter: ";" },
  interventionsIdf: { path: "interventions/interventions_idf.csv", delimiter: "," },
  interventionsLyon: { path: "interventions/interventions_lyon.csv", delimiter: ";" },
  planifiees: { path: "interventions/interventions_planifiees.csv", delimiter: "," },
  stockMagasins: { path: "stock/stock_magasins.csv", delimiter: "," },
  stockVehicules: { path: "stock/stock_vehicules.csv", delimiter: "," },
  parc: { path: "parc/parc_equipements.csv", delimiter: "," },
  contrats: { path: "contrats/contrats_maintenance.csv", delimiter: "," },
  pieces: { path: "interventions/pieces_utilisees.csv", delimiter: "," },
  catalogue: { path: "stock/catalogue_pieces.csv", delimiter: "," },
};

export function loadRaw(dataDir: string): RawData {
  const out = {} as RawData;
  for (const [k, f] of Object.entries(RAW_FILES) as [keyof RawData, { path: string; delimiter: string }][]) {
    out[k] = parseCsv(readFileSync(join(dataDir, f.path), "utf8"), f.delimiter);
  }
  return out;
}
