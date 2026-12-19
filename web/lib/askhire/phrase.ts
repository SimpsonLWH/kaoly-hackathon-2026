// Optional Claude phrasing for drafted messages. The model sees only the facts (amounts, dates, plan), never customer
// data. Output must pass the guard and keep every fact; otherwise the deterministic draft stays. Nothing is sent.
import { block, checkOutput } from "../guard";
import { TOM_MODEL } from "../tom/llm";
import type { DocDraft } from "./docs";
import type { DraftInput } from "./docs";

const SYSTEM = `You polish short business letters for Brévane Froid & Cuisine, a commercial refrigeration repair company in Paris and Lyon.
- Keep the same language as the draft. Polite, plain, short. No names, addresses, links, phone numbers or new amounts.
- Keep every value from <facts> exactly as written. Do not add facts.
- Return only the letter text.`;

async function polish(apiKey: string, d: DocDraft, facts: Record<string, string>): Promise<string | null> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: TOM_MODEL,
      max_tokens: 800,
      system: SYSTEM,
      messages: [{ role: "user", content: block("facts", JSON.stringify(facts), 600) + "\n" + block("draft", d.text, 2000) }],
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string }[] };
  if (json.stop_reason === "refusal") return null;
  return json.content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim() || null;
}

export async function phraseDrafts(input: DraftInput, apiKey = process.env.ANTHROPIC_API_KEY): Promise<DocDraft[]> {
  if (!apiKey || !input.fallback.length) return input.fallback;
  const allowed = Object.values(input.facts).join(" ");
  return Promise.all(
    input.fallback.map(async (d) => {
      try {
        const t = await polish(apiKey, d, input.facts);
        const keeps = t !== null && Object.values(input.facts).every((v) => t.includes(v));
        if (t && keeps && !checkOutput(t, { maxChars: 1200, allowedText: allowed + " " + d.text }).length) {
          return { ...d, text: t, via: "model" as const };
        }
      } catch {
        // fall through to the deterministic draft
      }
      return d;
    }),
  );
}
