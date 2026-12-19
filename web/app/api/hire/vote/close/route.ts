// POST /api/hire/vote/close: close the vote and hire the winner with the generic hiring engine. Repeat calls return the first result.
import { NextResponse } from "next/server";
import { closeAndHire } from "@/lib/hire/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const r = await closeAndHire();
  return NextResponse.json(r, { status: r.created ? 201 : 200 });
}
