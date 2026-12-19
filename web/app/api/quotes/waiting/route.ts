import { NextResponse } from "next/server";
import { waitingQuotes } from "@/lib/quotes/waiting";

export const runtime = "nodejs";

// GET /api/quotes/waiting: the quotes drafted and never sent, with value, request date, age, branch and work type.
export async function GET() {
  return NextResponse.json({ ok: true, ...waitingQuotes() });
}
