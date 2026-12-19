import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { getStore } from "@/lib/store";
import { readCounters } from "@/lib/store/events";

export const dynamic = "force-dynamic";

/** Ledger totals in integer cents (HT). `all` = every visitor, `session` = this visitor. */
export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  const totals = await readCounters(getStore(), s.sid);
  return jsonWithSession({ unit: "cents", vat_basis: "HT", ...totals }, s);
}
