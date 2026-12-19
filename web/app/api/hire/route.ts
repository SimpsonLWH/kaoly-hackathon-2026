// POST /api/hire { employee_id: "emp_parts_01", session_id?, dispatch?: boolean }
// Persists the Hire once (repeat calls return the existing hire), emits the
// stock_candidate handoff, then lets Dispatch consume pending handoffs.
import { NextResponse } from "next/server";
import { hireParts } from "@/lib/parts/hire";
import { consumePending } from "@/lib/dispatch/consume";
import { PARTS_ID } from "@/lib/dispatch/events";
import { jsonBody, loadTables, sessionFrom, store } from "@/lib/parts/runtime";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await jsonBody(req);
  const employee_id = body.employee_id ?? PARTS_ID;
  if (employee_id !== PARTS_ID) {
    return NextResponse.json({ error: `hire not supported for ${String(employee_id)}` }, { status: 404 });
  }
  const s = store();
  const t = loadTables();
  const now = new Date().toISOString();
  const session_id = sessionFrom(req, body);
  const hired = await hireParts(s, { tables: t, now, session_id });
  const dispatch = body.dispatch === false ? [] : await consumePending(s, t, now);
  return NextResponse.json({ ...hired, dispatch }, { status: hired.created ? 201 : 200 });
}
