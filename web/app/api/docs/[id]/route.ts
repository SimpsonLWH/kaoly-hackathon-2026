// GET /api/docs/<id>: one document written by an AI employee, with its review state.
import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { getDoc } from "@/lib/askhire/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const doc = /^wd_[a-z0-9_]{1,60}$/.test(id) ? await getDoc(getStore(), id) : null;
  if (!doc) return NextResponse.json({ ok: false, error: "not found" }, { status: 404 });
  return NextResponse.json({ ok: true, doc });
}
