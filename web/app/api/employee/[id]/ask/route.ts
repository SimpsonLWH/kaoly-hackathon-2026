import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { EMPLOYEES, STARTERS, amountsIn, employeeSystem, isEmployeeId, slicePages } from "@/lib/employee/slice";
import { getStore } from "@/lib/store";
import { readFeed } from "@/lib/store/events";
import { sessionFrom } from "@/lib/store/http";
import { getCaseView } from "@/lib/tom/machine";
import { getTomStore } from "@/lib/tom/server";
import { askWiki, askWikiStream } from "@/lib/wiki/ask";
import { nicheAnswer, withSources } from "@/lib/speech/niche-answer";
import { isFrench, isIntro, nicheOf } from "@/lib/speech/niche";
import { introAnswer } from "@/lib/speech/niche-answer";
import type { WikiPage } from "@/lib/wiki/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const eur = (cents: number) => `€${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** This visitor's newest quote case, as a page Tom can cite. */
async function visitorCase(sid: string, events: { session_id: string | null; ref?: { case_id?: string } }[]): Promise<WikiPage | null> {
  const id = events.find((e) => e.session_id === sid && e.ref?.case_id)?.ref?.case_id;
  if (!id) return null;
  const v = await getCaseView(getTomStore(), id).catch(() => null);
  if (!v) return null;
  const state = v.quote.state.replace(/_/g, " ");
  return {
    slug: "case-your-request",
    type: "topic",
    title: "Your quote request",
    summary: "The quote request you started on this site.",
    tags: [],
    employees: ["emp_tom_01"],
    related: [],
    facts: [
      { id: "case-your-request#1", text: `Your quote request is now: ${state}. The quote is ${eur(v.quote.value_cents)} excluding VAT with ${v.quote.lines.length} lines.`, sources: [{ file: "case", key: "quote" }] },
      ...v.quote.missing.filter((m) => !m.answered_at).slice(0, 3).map((m, i) => ({ id: `case-your-request#${i + 2}`, text: `Still missing: ${m.field.replace(/_/g, " ")}.`, sources: [{ file: "case", key: "missing" }] })),
    ],
  };
}

/** POST /api/employee/[id]/ask[?stream=1] {question} — an answer from this AI employee, grounded on their own data,
 * their recent work (this visitor's and shared) and their wiki pages. Same guard and stream format as /api/wiki/ask. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isEmployeeId(id)) return NextResponse.json({ error: "unknown_employee", id }, { status: 404 });
  let body: { question?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 500) : "";
  if (!question) return NextResponse.json({ error: "missing_question" }, { status: 400 });
  const s = sessionFrom(req);
  // Billing chaser, Dispatch and Parts coordinator answer only their niche, computed from their data; anything else
  // gets a one-sentence hand-off. Same answer shape and stream format as the wiki answer.
  const niche = nicheOf(id);
  if (niche && (niche !== "tom" || isIntro(question))) {
    const r = niche === "tom" ? introAnswer("tom", isFrench(question)) : await nicheAnswer(niche, question, s.fresh ? null : s.sid);
    const answer = { answer: withSources(r), citations: [], handoff: r.handoff ?? null, employee: { id, name: EMPLOYEES[id].name } };
    if (req.nextUrl.searchParams.get("stream") === "1") {
      const enc = new TextEncoder();
      const body = `event: delta\ndata: ${JSON.stringify({ type: "delta", text: answer.answer })}\n\nevent: done\ndata: ${JSON.stringify({ type: "done", answer })}\n\n`;
      return new Response(enc.encode(body), { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform" } });
    }
    return NextResponse.json(answer);
  }
  const events = await readFeed(getStore(), s.fresh ? null : s.sid, 200).catch(() => []);
  const pages = slicePages(id, events);
  if (id === "emp_tom_01" && !s.fresh) {
    const mine = await visitorCase(s.sid, events);
    if (mine) pages.splice(1, 0, mine);
  }
  const opts = {
    employee: id,
    limit: 3,
    extraPages: pages,
    system: employeeSystem(id),
    starters: STARTERS[id],
    allowedAmounts: amountsIn(pages),
  };
  if (req.nextUrl.searchParams.get("stream") === "1") {
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        for await (const ev of askWikiStream(question, opts)) {
          controller.enqueue(enc.encode(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`));
        }
        controller.close();
      },
    });
    return new Response(stream, {
      headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" },
    });
  }
  return NextResponse.json({ ...(await askWiki(question, opts)), employee: { id, name: EMPLOYEES[id].name } });
}
