import { NextResponse } from "next/server";
import { askWiki, askWikiStream } from "@/lib/wiki/ask";

export const runtime = "nodejs";
export const maxDuration = 30;

/** POST /api/wiki/ask[?stream=1] {question, employee?} — grounded answer with citations; retrieval-only without ANTHROPIC_API_KEY. */
export async function POST(req: Request) {
  let body: { question?: unknown; employee?: unknown; page?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 500) : "";
  if (!question) return NextResponse.json({ error: "missing_question" }, { status: 400 });
  const employee = typeof body.employee === "string" ? body.employee : undefined;
  const page = typeof body.page === "string" && /^[a-z0-9_-]{1,80}$/.test(body.page) ? body.page : undefined;
  if (new URL(req.url).searchParams.get("stream") === "1") {
    // Server-sent events: "delta" text as each checked sentence passes the guard, then "done" (or "replace") with the
    // whole answer and its citations.
    const enc = new TextEncoder();
    const body = new ReadableStream({
      async start(controller) {
        for await (const ev of askWikiStream(question, { employee, page })) {
          controller.enqueue(enc.encode(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`));
        }
        controller.close();
      },
    });
    return new Response(body, {
      headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" },
    });
  }
  return NextResponse.json(await askWiki(question, { employee, page }));
}
