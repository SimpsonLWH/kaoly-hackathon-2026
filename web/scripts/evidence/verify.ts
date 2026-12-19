// Recompute every fact from the raw data and compare with the committed manifest.
// Exit code 1 on any mismatch. Run: npx -y tsx web/scripts/evidence/verify.ts
import { readFileSync } from "node:fs";
import { loadRaw } from "../../lib/evidence/raw";
import { computeAllFacts } from "../../lib/evidence/facts";
import type { EvidenceManifest } from "../../lib/evidence/types";
import { DATA_DIR, MANIFEST_PATH } from "./common";

const stored: EvidenceManifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
const fresh = computeAllFacts(loadRaw(DATA_DIR));
let failures = 0;
const storedById = new Map(stored.facts.map((f) => [f.id, f]));
for (const f of fresh) {
  const s = storedById.get(f.id);
  const same = s && JSON.stringify(s) === JSON.stringify(f);
  if (!same) {
    failures++;
    console.error(`MISMATCH ${f.id}: manifest=${s ? s.value : "missing"} recomputed=${f.value}`);
    if (s) for (const k of Object.keys(f.details)) if (JSON.stringify(s.details[k]) !== JSON.stringify(f.details[k])) console.error(`  details.${k}: ${JSON.stringify(s.details[k])} -> ${JSON.stringify(f.details[k])}`);
  } else console.log(`ok       ${f.id.padEnd(16)} ${f.value} ${f.unit}  [${f.status}]`);
}
for (const s of stored.facts) if (!fresh.some((f) => f.id === s.id)) { failures++; console.error(`EXTRA in manifest: ${s.id}`); }
if (failures) { console.error(`${failures} fact(s) failed verification`); process.exit(1); }
console.log(`all ${fresh.length} facts verified against raw data in ${DATA_DIR}`);
