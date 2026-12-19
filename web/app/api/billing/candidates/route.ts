import type { NextRequest } from "next/server";
import { getBillingAnalysis } from "@/lib/billing/load";
import { getBillingStore } from "@/lib/billing/storeProvider";
import { ledgerTotals, listItems } from "@/lib/billing/service";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Mints the visitor session cookie, so the billing page can approve without visiting another page first.
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const s = sessionFrom(req);
  const sid = s.fresh ? null : s.sid;
  const category = url.searchParams.get("category") === "billed_overdue" ? "billed_overdue" : "candidate_unbilled";
  const a = getBillingAnalysis();
  const store = getBillingStore();
  const page = await listItems(store, a, {
    category,
    limit: Number(url.searchParams.get("limit") ?? 25),
    offset: Number(url.searchParams.get("offset") ?? 0),
    session_id: sid,
  });
  return jsonWithSession({
    snapshot_date: a.snapshot_date,
    closure_cutoff: a.closure_cutoff,
    category,
    totals: a.totals,
    counts: a.counts,
    method: a.method,
    ledger: await ledgerTotals(store, sid),
    ...page,
  }, s);
}
