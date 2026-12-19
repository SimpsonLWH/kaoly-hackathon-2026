// Reads the raw files this area needs from data/. Server-only (uses fs).
// Integrator: swap these reads for the shared loader in web/lib/data when ready.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { parseCsv, type Row } from "./csv";
import { FILES, type StockTables } from "./match";

export function dataDir(): string {
  const candidates = [
    process.env.KAOLY_DATA_DIR,
    path.resolve(process.cwd(), "data"),
    path.resolve(process.cwd(), "../data"),
    path.resolve(process.cwd(), "../../data"),
  ].filter((p): p is string => Boolean(p));
  for (const c of candidates) if (existsSync(path.join(c, FILES.planned))) return c;
  throw new Error(`data dir not found; set KAOLY_DATA_DIR (tried ${candidates.join(", ")})`);
}

const cache = new Map<string, Row[]>();
export function readRows(file: string): Row[] {
  const hit = cache.get(file);
  if (hit) return hit;
  const rows = parseCsv(readFileSync(path.join(dataDir(), file), "utf8"));
  cache.set(file, rows);
  return rows;
}

export interface RawTables extends StockTables {
  planned: Row[];
  roster: Row[];
  staff: Row[];
}

/** Load all tables. Staff rows keep only non-personal fields (no names, no emails). */
export function loadTables(): RawTables {
  return {
    planned: readRows(FILES.planned),
    catalogue: readRows(FILES.catalogue),
    warehouse: readRows(FILES.warehouse),
    vans: readRows(FILES.vans),
    roster: readRows(FILES.roster),
    staff: readRows(FILES.staff).map((r) => ({
      matricule: r.matricule,
      poste: r.poste,
      site: r.site,
      date_sortie: r.date_sortie,
      niveau_technique: r.niveau_technique,
    })),
  };
}
