// Recompute every evidence fact from the raw data and write web/data/evidence/manifest.json.
// Run: npx -y tsx web/scripts/evidence/build.ts
import { writeFileSync } from "node:fs";
import { loadRaw } from "../../lib/evidence/raw";
import { AS_OF, SNAPSHOT_DATE, computeAllFacts } from "../../lib/evidence/facts";
import { MANIFEST_VERSION } from "../../lib/evidence/manifest";
import type { EvidenceManifest } from "../../lib/evidence/types";
import { DATA_DIR, MANIFEST_PATH, RISK_PATH } from "./common";
import { buildRiskReport } from "../../lib/evidence/risk";

const raw = loadRaw(DATA_DIR);
const manifest: EvidenceManifest = {
  version: MANIFEST_VERSION,
  data_snapshot: SNAPSHOT_DATE,
  as_of: AS_OF,
  generator: "web/scripts/evidence/build.ts (facts from web/lib/evidence/facts.ts)",
  facts: computeAllFacts(raw),
};
writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
for (const f of manifest.facts) console.log(`${f.id.padEnd(16)} ${f.status.padEnd(28)} ${f.value} ${f.unit}`);
console.log(`wrote ${MANIFEST_PATH}`);
const risk = buildRiskReport(raw.devis, SNAPSHOT_DATE);
writeFileSync(RISK_PATH, JSON.stringify(risk, null, 2) + "\n");
console.log(`risk: ${risk.ranked_a_envoyer.length} a_envoyer ranked; top-10 late ${risk.evaluation.late_in_top_k}/10 vs base rate ${risk.evaluation.late_rate_all.toFixed(3)}`);
