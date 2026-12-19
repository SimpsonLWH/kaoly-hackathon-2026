/**
 * Runtime reader for the prebuilt index in web/data/index/*.json (built by scripts/build-index.ts).
 * Server-only (uses fs). Each table loads lazily once per process.
 *
 *   import { loadIndex, findQuote } from "@/lib/data";
 *   const quotes = loadIndex("quotes");          // QuoteRec[] with src {file,key}
 *   const q = findQuote("DV26-01439");
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { IndexFiles, IndexName } from "./types";
import { unpack, type Packed } from "./pack";

export * from "./types";
export { buildIndex, RAW_PATHS } from "./build";
export { parseCsv, parseJsonl, eurosToCents, normDate } from "./parse";

const cache = new Map<IndexName, unknown[]>();

export function indexDir(): string {
  return process.env.KAOLY_INDEX_DIR ?? path.join(process.cwd(), "data", "index");
}

export function loadIndex<N extends IndexName>(name: N): IndexFiles[N] {
  const hit = cache.get(name);
  if (hit) return hit as IndexFiles[N];
  const packed = JSON.parse(readFileSync(path.join(indexDir(), `${name}.json`), "utf8")) as Packed;
  const recs = unpack<IndexFiles[N][number]>(packed);
  cache.set(name, recs);
  return recs as IndexFiles[N];
}

const byId = new Map<string, Map<string, unknown>>();
function lookup<N extends IndexName>(name: N, field: string, id: string): IndexFiles[N][number] | null {
  const ck = `${name}:${field}`;
  let m = byId.get(ck);
  if (!m) {
    m = new Map((loadIndex(name) as unknown as Record<string, unknown>[]).map((r) => [String(r[field]), r]));
    byId.set(ck, m);
  }
  return (m.get(id) as IndexFiles[N][number]) ?? null;
}

export const findQuote = (id: string) => lookup("quotes", "id", id);
export const findIntervention = (id: string) => lookup("interventions", "id", id);
export const findCustomer = (id: string) => lookup("customers", "id", id);
export const findStaff = (id: string) => lookup("staff", "id", id);
export const findPart = (ref: string) => lookup("parts", "ref", ref);
export const findContract = (id: string) => lookup("contracts", "id", id);
export const findInvoice = (id: string) => lookup("invoices", "id", id);

export function readManifest(): { counts: Record<string, number> } {
  return JSON.parse(readFileSync(path.join(indexDir(), "manifest.json"), "utf8"));
}
