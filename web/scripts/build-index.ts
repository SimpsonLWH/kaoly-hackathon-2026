/** Reads ../data (raw data room) and writes compact JSON to data/index/. Run: npm run build-index */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildIndex, RAW_PATHS } from "../lib/data/build";
import { INDEX_NAMES } from "../lib/data/types";
import { pack } from "../lib/data/pack";

const webDir = path.resolve(__dirname, "..");
const rawDir = process.env.RAW_DATA_DIR ?? path.resolve(webDir, "../data");
const outDir = path.join(webDir, "data/index");

const raw: Record<string, string> = {};
for (const p of RAW_PATHS) raw[p] = readFileSync(path.join(rawDir, p), "utf8");
const index = buildIndex(raw);
mkdirSync(outDir, { recursive: true });
const manifest: Record<string, number> = {};
for (const name of INDEX_NAMES) {
  writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(pack(index[name] as never[])));
  manifest[name] = index[name].length;
}
writeFileSync(
  path.join(outDir, "manifest.json"),
  JSON.stringify({ built_from: "data/ (see data/SCHEMA.json)", counts: manifest }, null, 2),
);
console.log(manifest);
