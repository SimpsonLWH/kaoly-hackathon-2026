// A company brain answer as it is written (POST /api/wiki/ask?stream=1), and the tidy form the reader sees:
// fact marks numbered by page, repeats dropped, sources named by page title only.

import type { BrainAnswer } from "./wiki";

/** Asks the brain and calls `onText` with the answer so far as each checked sentence arrives. Answers the whole
 * answer with its citations. A server without streaming answers JSON; that works too. */
export function streamBrain(
  question: string,
  employee: string | undefined,
  onText: (text: string) => void,
  page?: string,
): Promise<BrainAnswer> {
  return streamAnswer("/api/wiki/ask", { question, ...(employee ? { employee } : {}), ...(page ? { page } : {}) }, onText);
}

/** One AI employee's answer from their own slice (POST /api/employee/<id>/ask?stream=1), streamed the same way. */
export function streamEmployee(id: string, question: string, onText: (text: string) => void): Promise<BrainAnswer> {
  return streamAnswer(`/api/employee/${encodeURIComponent(id)}/ask`, { question }, onText);
}

async function streamAnswer(path: string, body: Record<string, string>, onText: (text: string) => void): Promise<BrainAnswer> {
  const res = await fetch(`${path}?stream=1`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "text/event-stream" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  if (!res.body || !(res.headers.get("content-type") ?? "").includes("event-stream")) return (await res.json()) as BrainAnswer;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let wire = "";
  let text = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    wire += decoder.decode(value, { stream: true });
    let end: number;
    while ((end = wire.indexOf("\n\n")) >= 0) {
      const frame = wire.slice(0, end);
      wire = wire.slice(end + 2);
      const data = frame.split("\n").find((l) => l.startsWith("data:"));
      if (!data) continue;
      const ev = JSON.parse(data.slice(5)) as { type: string; text?: string; answer?: BrainAnswer };
      if (ev.type === "delta" && ev.text) {
        text += ev.text;
        onText(text);
      } else if ((ev.type === "done" || ev.type === "replace") && ev.answer) {
        return ev.answer;
      }
    }
  }
  throw new Error(`${path}: the answer stopped early`);
}

export type AnswerSource = { n: number; slug: string; title: string; files: string[] };

const RUN = /(?:\s*\[[a-z0-9_-]+#[^\]\s]*\])+/g;
const MARK = /\[([a-z0-9_-]+)#[^\]\s]*\]/g;

/** The answer with each "[page#fact]" mark as a page number "[n]" (one number per page, in order of first use), a run
 * of marks citing each number once ("[3] [3]" is "[3]"), and an unfinished mark at the end left out. `cite` writes
 * each number. */
export function tidyAnswer(
  raw: string,
  citations: BrainAnswer["citations"] = [],
  cite: (n: number, title: string) => string = (n) => `[${n}]`,
): { text: string; sources: AnswerSource[] } {
  const order: string[] = [];
  const titleOf = (slug: string) => citations.find((c) => c.slug === slug)?.title ?? "";
  const text = raw.replace(/\s*\[[^\]]*$/, "").replace(RUN, (run) => {
    const nums: number[] = [];
    for (const m of run.matchAll(MARK)) {
      const slug = m[1] ?? "";
      let i = order.indexOf(slug);
      if (i < 0) i = order.push(slug) - 1;
      if (!nums.includes(i + 1)) nums.push(i + 1);
    }
    return nums.map((n) => ` ${cite(n, titleOf(order[n - 1] ?? ""))}`).join("");
  });
  const sources = order.map((slug, i) => {
    const files: string[] = [];
    for (const c of citations.filter((x) => x.slug === slug))
      for (const s of c.sources ?? []) {
        const f = s.key ? `${s.file} (${s.key})` : s.file;
        if (!files.includes(f) && files.length < 4) files.push(f);
      }
    return { n: i + 1, slug, title: titleOf(slug), files };
  });
  return { text: text.trim(), sources };
}
