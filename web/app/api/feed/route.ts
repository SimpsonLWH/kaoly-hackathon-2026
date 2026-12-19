import type { NextRequest } from "next/server";
import { jsonWithSession, sessionFrom } from "@/lib/store/http";
import { getStore } from "@/lib/store";
import { readFeed } from "@/lib/store/events";
import { getCaseView } from "@/lib/tom/machine";
import { getTomStore } from "@/lib/tom/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const s = sessionFrom(req);
  const limit = Math.min(Number(req.nextUrl.searchParams.get("limit")) || 200, 500);
  const events = await readFeed(getStore(), s.sid, limit);
  // A shared event links its case only when every visitor can open that case (an email case with a thread).
  // Otherwise the case id is left out, so no visitor polls or links a case that answers 404.
  const ids = [...new Set(events.filter((e) => !e.session_id && e.ref?.case_id).map((e) => e.ref.case_id as string))];
  const tom = getTomStore();
  const open = new Set<string>();
  await Promise.all(
    ids.map(async (id) => {
      const v = await getCaseView(tom, id).catch(() => null);
      if (v && v.case.origin === "email") open.add(id);
    }),
  );
  const shown = events.map((e) => {
    if (e.session_id || !e.ref?.case_id || open.has(e.ref.case_id)) return e;
    const { case_id: _gone, ...ref } = e.ref;
    return { ...e, ref };
  });
  return jsonWithSession({ events: shown }, s);
}
