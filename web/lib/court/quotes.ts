// Memo quotes for the court sequence. Each `raw` string is copied verbatim from the
// English translation in data/context-en/documents/. Line breaks and markdown are kept
// in `raw` so a test can find it in the source file. `text` is the display form.

export type MemoFile =
  | "context-en/documents/procedure_sauvegarde_2026-10.md"
  | "context-en/documents/cr_codir_2026-11-19.md";

export const MEMO_FILES: Record<"procedure" | "codir", MemoFile> = {
  procedure: "context-en/documents/procedure_sauvegarde_2026-10.md",
  codir: "context-en/documents/cr_codir_2026-11-19.md",
};

export interface MemoQuote {
  id: string;
  file: MemoFile; // path under data/
  line_start: number; // 1-based, inclusive
  line_end: number;
  raw: string; // verbatim, may include "\n" and "**"
  text: string; // display form: markdown removed, line breaks as spaces
}

/** Display form of a verbatim quote: drop markdown bold, join wrapped lines. */
export function displayText(raw: string): string {
  return raw.replace(/\*\*/g, "").replace(/\s*\n\s*/g, " ").trim();
}

function q(id: string, file: MemoFile, line_start: number, line_end: number, raw: string): MemoQuote {
  return { id, file, line_start, line_end, raw, text: displayText(raw) };
}

const P = MEMO_FILES.procedure;
const C = MEMO_FILES.codir;

export const QUOTES = {
  // Opening: rejected options and the written brief
  hiring_denied: q("hiring_denied", C, 9, 9,
    "The two pending hiring requests (after-sales service desk, sales administration) are denied."),
  otherwise_reorg: q("otherwise_reorg", P, 17, 17,
    "Otherwise, it goes into judicial reorganization."),
  brief_january: q("brief_january", C, 14, 14,
    "What can change starting in January without hiring."),
  brief_ai_absorb: q("brief_ai_absorb", C, 15, 15,
    "Whether AI can absorb the workload of Customer Service and Sales Administration, since we cannot hire."),

  // Time-lapse framing
  observation_period: q("observation_period", P, 16, 16,
    "A six-month observation period, renewable."),
  plan_deadline: q("plan_deadline", P, 16, 17,
    "We must submit to the court, before June 30, 2027,\na plan showing that the company returns to break-even."),

  // Beat 1: return to break-even
  break_even_1m: q("break_even_1m", C, 8, 8,
    "to be credible, this plan must show a return to break-even, i.e., roughly **€1M better net result per year**"),

  // Beat 2: cash as early as the first half
  cash_first_half: q("cash_first_half", P, 19, 19,
    "Roughly €1M per year better on the bottom line, and cash generated as early as the first half."),
  invoice_everything: q("invoice_everything", P, 22, 22,
    "Invoice everything we do, collect what we are owed, and tell me everything that does not work."),

  // Beat 3: no hires, no replacements, no temps; no layoffs
  no_hiring: q("no_hiring", P, 12, 12,
    "No hiring, no replacing departing employees, no additional temp workers without her approval."),
  no_layoffs: q("no_layoffs", P, 19, 20,
    "Without\nlayoffs: that is my commitment."),

  // Beat 4: no investment above €10k without approval
  no_investment_10k: q("no_investment_10k", P, 13, 13,
    "No investment above €10k without her approval."),
  approves_major: q("approves_major", P, 11, 11,
    "She approves major expenses."),

  // Beat 5: stop losing the money we already earn
  stop_losing: q("stop_losing", P, 20, 20,
    "We will therefore have to stop losing the money we already earn."),
} satisfies Record<string, MemoQuote>;

export type QuoteId = keyof typeof QUOTES;
export const ALL_QUOTES: MemoQuote[] = Object.values(QUOTES);
