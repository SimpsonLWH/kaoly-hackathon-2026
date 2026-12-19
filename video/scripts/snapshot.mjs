// Fetches a JSON snapshot of the live app's APIs into data/snapshot.json. The video reads only this file.
import { writeFile } from "node:fs/promises";

const BASE = process.env.KAOLY_BASE ?? "https://kaoly-brevane.vercel.app";
const PATHS = ["employees", "feed", "approvals", "counter", "quotes/waiting", "evidence", "parts", "wiki/contradiction-bill-everything", "wiki/contradiction-quote-turnaround", "dispatch"];
// The proven email case: the bakery freezer request Tom quoted at €250.42.
const CASE_ID = process.env.KAOLY_CASE ?? "case_0caf4020-69fd-4785-a50d-fb3d21499fcb";

async function get(path) {
  const res = await fetch(`${BASE}/api/${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

const out = { fetched_at: new Date().toISOString(), base: BASE, api: {} };
for (const p of PATHS) out.api[p] = await get(p);
out.api.case = await get(`cases/${CASE_ID}`);
await writeFile(new URL("../data/snapshot.json", import.meta.url), JSON.stringify(out, null, 1));
console.log("snapshot written", Object.keys(out.api).join(", "));
