// POST /api/dispatch/handoffs: Tom hands an accepted job to Dispatch.
// Body: { id, correlation_id, job_ref, branch?: "paris"|"lyon", quote_id?, case_id?, session_id? }
// Sender and recipient are fixed server-side. Repeat with the same id is a no-op.
import { NextResponse } from "next/server";
import { consumePending } from "@/lib/dispatch/consume";
import { DISPATCH_ID, emitHandoff, TOM_ID } from "@/lib/dispatch/events";
import { jsonBody, loadTables, sessionFrom, store } from "@/lib/parts/runtime";

export const dynamic = "force-dynamic";
const ID = /^[A-Za-z0-9_:-]{1,80}$/;

export async function POST(req: Request) {
  const b = await jsonBody(req);
  const pick = (k: string) => (typeof b[k] === "string" && ID.test(b[k] as string) ? (b[k] as string) : undefined);
  const id = pick("id");
  const job_ref = pick("job_ref");
  if (!id || !job_ref) return NextResponse.json({ error: "id and job_ref required" }, { status: 400 });
  const branch = b.branch === "lyon" || b.branch === "paris" ? b.branch : undefined;
  const now = new Date().toISOString();
  const s = store();
  const { handoff, created } = await emitHandoff(s, {
    id: `ho_tom_${id}`,
    from: TOM_ID,
    to: DISPATCH_ID,
    correlation_id: pick("correlation_id") ?? id,
    kind: "accepted_job",
    payload: { job_ref, branch, quote_id: pick("quote_id"), case_id: pick("case_id") },
    created_at: now,
    consumed_at: null,
    session_id: sessionFrom(req, b),
  });
  const dispatch = b.dispatch === false ? [] : await consumePending(s, loadTables(), now);
  return NextResponse.json({ handoff, created, dispatch }, { status: created ? 201 : 200 });
}
