import type { SourceRef } from "../contract";
import { getPage, searchWiki } from "./index";
import type { WikiPage } from "./types";

export interface WikiAnswer {
  question: string;
  mode: "llm" | "retrieval_only";
  answer: string;
  citations: { slug: string; title: string; fact_id?: string; sources: SourceRef[] }[];
  pages: { slug: string; title: string; summary: string }[];
}

const MODEL = "claude-sonnet-5-5";

function context(pages: WikiPage[]): string {
  return pages
    .map((p) => `<page slug="${p.slug}" title="${p.title}">\n${p.summary}\n${p.facts.slice(0, 40).map((f) => `[${f.id}] ${f.text}`).join("\n")}\n</page>`)
    .join("\n\n");
}

/** Answer a question grounded only on retrieved wiki pages. Uses Claude when ANTHROPIC_API_KEY is set, else returns top pages. */
export async function askWiki(question: string, opts: { employee?: string; limit?: number; fetchImpl?: typeof fetch } = {}): Promise<WikiAnswer> {
  const hits = searchWiki(question, { employee: opts.employee, limit: opts.limit ?? 5 });
  const pages = hits.map((h) => getPage(h.slug)!).filter(Boolean);
  const pageList = pages.map((p) => ({ slug: p.slug, title: p.title, summary: p.summary }));
  const fallback = (): WikiAnswer => ({
    question,
    mode: "retrieval_only",
    answer: hits.length
      ? hits.map((h) => `${h.title}: ${(h.matched_facts[0]?.text ?? h.summary)}`).join("\n")
      : "No wiki page matches this question.",
    citations: hits.flatMap((h) => h.matched_facts.slice(0, 2).map((f) => ({ slug: h.slug, title: h.title, fact_id: f.id, sources: f.sources }))),
    pages: pageList,
  });
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key || !pages.length) return fallback();

  const factById = new Map(pages.flatMap((p) => p.facts.map((f) => [f.id, { p, f }] as const)));
  try {
    const res = await (opts.fetchImpl ?? fetch)("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01",
        "anthropic-beta": "server-side-fallback-2026-07-01",
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: MODEL,
        fallbacks: "default",
        // Thinking is on by default on this model and shares max_tokens; low effort keeps the answer fast.
        max_tokens: 4000,
        output_config: { effort: "low" },
        system:
          "You answer questions about Brévane Froid & Cuisine using ONLY the wiki pages provided. Every sentence that states a fact must end with the fact id in square brackets, e.g. [topic-overdue#12]. Never invent numbers. If the pages do not answer the question, say so. Answer in short plain English.",
        messages: [{ role: "user", content: `<wiki>\n${context(pages)}\n</wiki>\n\nQuestion: ${question}` }],
      }),
    });
    if (!res.ok) { log("fallback", `reason=http_${res.status}`); return fallback(); }
    const body = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string }[] };
    if (body.stop_reason === "refusal") { log("fallback", "reason=refusal"); return fallback(); }
    const answer = (body.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("").trim();
    if (!answer) { log("fallback", `reason=empty stop=${body.stop_reason}`); return fallback(); }
    log("model", `stop=${body.stop_reason}`);
    const ids = [...new Set([...answer.matchAll(/\[([a-z0-9-]+#\d+)\]/g)].map((m) => m[1]))].filter((id) => factById.has(id));
    return {
      question,
      mode: "llm",
      answer,
      citations: ids.map((id) => { const { p, f } = factById.get(id)!; return { slug: p.slug, title: p.title, fact_id: id, sources: f.sources }; }),
      pages: pageList,
    };
  } catch (e) {
    log("fallback", `reason=${(e as Error).name}`);
    return fallback();
  }
}

/** Which path ran; never logs the key or the question. */
function log(path: "model" | "fallback", detail: string) {
  console.info(`[wiki-ask] path=${path} model=${MODEL} ${detail}`);
}
