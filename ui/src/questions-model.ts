// A question Split asks you in a thread (ask.questions: one to three questions with choices; ask.options: pick one of a few
// things it found). The card is drawn from the question's own stored fields (convex/userInputs.ts `pending`); the shape of
// each is checked here, and a malformed one is not drawn. Pure, so it can be tested.

export type Choice = { label: string; detail: string | null };
export type Question = { text: string; choices: Choice[] };
export type QuestionCardData = {
  id: string;
  threadId: string | null;
  kind: "questions" | "options";
  questions: Question[];
};

/** One answer: a numbered choice (from 1), or your own words. */
export type Pick = { choice: number } | { other: string };

/** What one question may hold (convex/engine/tools/ask.ts). */
export const OTHER_MAX = 2000;

const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;

type Row = { _id: string; threadId: string | null; tool: string; input: unknown };

/** A pending question as a card, or null when it isn't one this page can draw. */
export function questionCard(row: Row): QuestionCardData | null {
  const input = row.input as Record<string, unknown> | null;
  if (!input || typeof input !== "object") return null;
  if (row.tool === "ask.questions") {
    const list = input.questions;
    if (!Array.isArray(list) || list.length === 0) return null;
    const questions: Question[] = [];
    for (const q of list as { question?: unknown; choices?: unknown }[]) {
      if (!q || !isText(q.question) || !Array.isArray(q.choices) || !q.choices.every(isText)) return null;
      questions.push({ text: q.question, choices: (q.choices as string[]).map((label) => ({ label, detail: null })) });
    }
    return { id: row._id, threadId: row.threadId, kind: "questions", questions };
  }
  if (row.tool === "ask.options") {
    const options = input.options;
    if (!isText(input.prompt) || !Array.isArray(options) || options.length === 0) return null;
    const choices: Choice[] = [];
    for (const o of options as { label?: unknown; detail?: unknown }[]) {
      if (!o || !isText(o.label)) return null;
      choices.push({ label: o.label, detail: isText(o.detail) ? o.detail : null });
    }
    return { id: row._id, threadId: row.threadId, kind: "options", questions: [{ text: input.prompt, choices }] };
  }
  return null;
}

/** Whether every question has an answer the backend will take: a choice, or own words that aren't empty or too long. */
export function answersReady(picks: (Pick | null)[], count: number): boolean {
  if (picks.length !== count) return false;
  return picks.every((p) => {
    if (p === null) return false;
    if ("choice" in p) return p.choice >= 1;
    return p.other.trim() !== "" && p.other.length <= OTHER_MAX;
  });
}
