import { NextResponse } from "next/server";
import { loadTomData } from "@/lib/tom/data";
import { getReplayProgress, runReplayBatch } from "@/lib/tom/replay";
import { getTomStore } from "@/lib/tom/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public, sanitized progress of the historical replay (all events simulated, mode historical_replay).
export async function GET() {
  const p = await getReplayProgress(getTomStore());
  return NextResponse.json({ ok: true, progress: p && { ...p, days_hist: undefined } });
}

// POST runs one bounded batch (max 500 rows). Call repeatedly (or from a cron) until finished_at is set.
export async function POST() {
  const p = await runReplayBatch(getTomStore(), loadTomData().quotes, { batchSize: 500 });
  return NextResponse.json({ ok: true, progress: { ...p, days_hist: undefined } });
}
