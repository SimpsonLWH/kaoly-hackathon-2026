import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { stageKey, validCode } from "../state/stage";
import { rawKV, resetHires } from "./reset";

export const dynamic = "force-dynamic";

// POST /api/court/reset-hires { code }: puts the Parts coordinator back to "The next hire" for the stage.
// Needs the code of a live court room. Deletes only hire keys; see reset.ts.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { code?: unknown };
  if (!validCode(body.code) || !(await getStore().get(stageKey(body.code))))
    return NextResponse.json({ error: "code needed" }, { status: 403 });
  const report = await resetHires(rawKV());
  return NextResponse.json({ ok: true, ...report });
}
