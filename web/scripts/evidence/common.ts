import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
/** Raw data room. Override with KAOLY_DATA_DIR. Default: <repo>/data. */
export const DATA_DIR = process.env.KAOLY_DATA_DIR ?? resolve(here, "../../../data");
export const MANIFEST_PATH = join(here, "../../data/evidence/manifest.json");
export const RISK_PATH = join(here, "../../data/evidence/risk_ranking.json");
