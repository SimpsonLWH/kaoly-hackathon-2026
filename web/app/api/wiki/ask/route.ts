import { NextResponse } from "next/server";
import { askWiki } from "@/lib/wiki/ask";

export const runtime = "nodejs";
export const maxDuration = 30;

/** POST /api/wiki/ask {question, employee?} — grounded answer with citations; retrieval-only without ANTHROPIC_API_KEY. */
export async function POST(req: Request) {
  let body: { question?: unknown; employee?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 500) : "";
  if (!question) return NextResponse.json({ error: "missing_question" }, { status: 400 });
  const employee = typeof body.employee === "string" ? body.employee : undefined;
  return NextResponse.json(await askWiki(question, { employee }));
}
