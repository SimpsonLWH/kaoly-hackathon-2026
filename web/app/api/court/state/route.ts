import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { ACTIONS, readStage, validCase, validCode, writeStage } from "./stage";

export const dynamic = "force-dynamic";

// GET /api/court/state?code=1234: the stage state the court screen shows for that room code.
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (!validCode(code)) return NextResponse.json({ error: "code needed" }, { status: 400 });
  return NextResponse.json({ state: await readStage(getStore(), code) }, { headers: { "cache-control": "no-store" } });
}

// POST /api/court/state { code, action, n?, path?, text? }
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!validCode(body?.code)) return NextResponse.json({ error: "code needed" }, { status: 403 });
  const action = ACTIONS.find((a) => a === body.action);
  if (!action) return NextResponse.json({ error: "bad action" }, { status: 400 });
  if (action === "case" && !validCase(body.n)) return NextResponse.json({ error: "bad case" }, { status: 400 });
  const { n, path, text } = body;
  const state = await writeStage(getStore(), body.code, action, Date.now(), { n, path, text });
  return NextResponse.json({ state });
}
