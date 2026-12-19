// GET /api/approvals?state=pending: one queue for every AI employee (Tom quotes, billing items).
import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { listQueue } from "@/lib/approvals/queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  const p = req.nextUrl.searchParams;
  const items = await listQueue(s.sid, {
    state: p.get("state"),
    billingLimit: Math.min(Number(p.get("billing") ?? 10) || 10, 50),
    overdueLimit: Math.min(Number(p.get("overdue") ?? 5) || 5, 50),
  });
  return jsonWithSession({ items }, s);
}
