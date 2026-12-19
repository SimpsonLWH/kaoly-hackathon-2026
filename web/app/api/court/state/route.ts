import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { ACTIONS, readStage, validCode, writeStage, type StageAction } from "./stage";

export const dynamic = "force-dynamic";

// GET /api/court/state?code=1234: the stage state the court screen shows for that room code.
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (!validCode(code)) return NextResponse.json({ error: "code needed" }, { status: 400 });
  return NextResponse.json({ state: await readStage(getStore(), code) }, { headers: { "cache-control": "no-store" } });
}

// POST /api/court/state { code, action: "next" | "toggle" | "lapse" | "hire" | "reset" }
// The code is the one shown on the court screen. Only stage state changes; no business data is touched.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { code?: unknown; action?: unknown };
  if (!validCode(body.code)) return NextResponse.json({ error: "code needed" }, { status: 403 });
  if (!ACTIONS.includes(body.action as StageAction)) return NextResponse.json({ error: "bad action" }, { status: 400 });
  const state = await writeStage(getStore(), body.code, body.action as StageAction);
  return NextResponse.json({ state });
}
