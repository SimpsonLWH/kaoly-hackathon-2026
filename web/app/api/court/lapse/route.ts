import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { K } from "@/lib/store/keys";
import type { LedgerEvent } from "@/lib/contract";

export const dynamic = "force-dynamic";

// GET /api/court/lapse: the counter history for the time-lapse. Each ledger entry with its time and amount,
// oldest first, so the court screen can climb the counter in the order the money moved. Read only.
export async function GET() {
  const all = await getStore().range<LedgerEvent>(K.ledger, -500, -1);
  const ledger = all
    .filter((e) => e.category === "pipeline" || e.category === "billable_candidate")
    .map((e) => ({ ts: e.ts, category: e.category, amount_cents: e.amount_cents }))
    .sort((a, b) => a.ts.localeCompare(b.ts));
  return NextResponse.json({ ledger }, { headers: { "cache-control": "no-store" } });
}
