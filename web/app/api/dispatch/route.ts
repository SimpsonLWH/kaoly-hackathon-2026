// GET /api/dispatch: sandbox calendar records, Dispatch handoffs, and double bookings in the planned export.
import { NextResponse } from "next/server";
import type { CalendarRecord, Handoff } from "@/lib/contract";
import { buildCalendar, findDoubleBookings } from "@/lib/dispatch/availability";
import { DISPATCH_ID, K, listHandoffs } from "@/lib/dispatch/events";
import { loadTables, sessionFrom, store } from "@/lib/parts/runtime";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = store();
  const session_id = sessionFrom(req);
  const visible = (x: { session_id: string | null }) => x.session_id === null || x.session_id === session_id;
  const handoffs = (await listHandoffs(s, DISPATCH_ID)).filter(visible);
  const ids = new Set(handoffs.map((h: Handoff) => h.id));
  const calendar = (await s.range<CalendarRecord>(K.calendarList, 0, -1)).filter((c) => ids.has(c.created_from_handoff));
  const t = loadTables();
  const doubles = findDoubleBookings(buildCalendar(t.planned, t.roster));
  return NextResponse.json({
    calendar,
    handoffs,
    double_bookings: { groups: doubles.length, jobs: doubles.reduce((n, d) => n + d.planif_ids.length, 0), items: doubles },
  });
}
