// Check every canonical number used in the app, README and pitch against the raw data.
// Each line recomputes a fact (web/lib/evidence/facts.ts) and compares it with the published figure.
// Exit code 1 on any mismatch. Run from web/: npx tsx scripts/evidence/canonical.ts
import { loadRaw } from "../../lib/evidence/raw";
import { computeAllFacts } from "../../lib/evidence/facts";
import { DATA_DIR } from "./common";

const facts = new Map(computeAllFacts(loadRaw(DATA_DIR)).map((f) => [f.id, f]));
const get = (id: string) => {
  const f = facts.get(id);
  if (!f) throw new Error(`fact ${id} missing`);
  return f;
};

const CANON: { text: string; actual: () => string; expected: string }[] = [
  { text: "Median request-to-send for sent quotes", actual: () => `${get("six_days").value} days`, expected: "6 days" },
  { text: "Sent quotes out within 2 days", actual: () => `${get("within_2_days").details.share_pct_1dp}% (${get("within_2_days").value}/${get("within_2_days").details.sent_quotes})`, expected: "17.3% (834/4830)" },
  { text: "Never-sent drafts (a_envoyer), face value HT", actual: () => `${get("a_envoyer_34").details.quotes} quotes, ${get("a_envoyer_34").value} cents`, expected: "34 quotes, 52764471 cents" },
  { text: "Showcase quote DV26-01439 HT", actual: () => `${get("dv26_01439").value} cents, ${get("dv26_01439").details.date_demande}, ${get("dv26_01439").details.intervention_liee}`, expected: "824209 cents, 2026-10-02, INT-IDF-2026-15304" },
  { text: "Jobs blocked on parts / part in the building", actual: () => `${get("parts_43_15").value}/${get("parts_43_15").details.in_branch_warehouse_qty_aware}`, expected: "43/15" },
  { text: "Overdue invoices TTC (already billed)", actual: () => `${get("overdue_1_94m").value} cents`, expected: "193592189 cents" },
  { text: "Unbilled older out-of-contract visits HT (Paris)", actual: () => `${get("unbilled_63k").details.candidates} visits, ${get("unbilled_63k").value} cents`, expected: "484 visits, 11971015 cents" },
];

let failures = 0;
for (const c of CANON) {
  const a = c.actual();
  const ok = a === c.expected;
  if (!ok) failures++;
  console.log(`${ok ? "ok      " : "MISMATCH"} ${c.text.padEnd(50)} ${a}${ok ? "" : `  (expected ${c.expected})`}`);
}
if (failures) {
  console.error(`${failures} canonical number(s) do not reproduce`);
  process.exit(1);
}
console.log(`all ${CANON.length} canonical numbers reproduce from ${DATA_DIR}`);
