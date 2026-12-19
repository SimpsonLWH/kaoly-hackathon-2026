// POST /api/dispatch/consume: Dispatch consumes every pending handoff once. Safe to repeat.
import { NextResponse } from "next/server";
import { consumePending } from "@/lib/dispatch/consume";
import { loadTables, store } from "@/lib/parts/runtime";

export const dynamic = "force-dynamic";

export async function POST() {
  const results = await consumePending(store(), loadTables(), new Date().toISOString());
  return NextResponse.json({ consumed: results.length, results });
}
