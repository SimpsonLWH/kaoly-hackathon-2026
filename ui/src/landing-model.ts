// The helpers the public landing page (/welcome) needs beyond its markup: the waitlist's answer and a typed line's timing.

export type JoinState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; message: string }
  | { kind: "error"; message: string };

/** What a failed join says: the server's plain refusal when it sent one, otherwise a short retry line. */
export function joinProblem(err: unknown): string {
  const data = (err as { data?: unknown })?.data;
  if (typeof data === "string" && data.length < 200) return data;
  return "That didn't go through. Please try again.";
}

/** The landing's own check of an email before it is sent: what to say when it is not one, or null when it is. */
export function emailProblem(email: string): string | null {
  const v = email.trim();
  if (v.length > 0 && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return null;
  return "Add an email with an @ and a domain, like you@example.com.";
}

/** How much of a text is showing after `elapsed` milliseconds, at `perSecond` characters a second. */
export function typedPart(text: string, elapsed: number, perSecond = 38): string {
  const n = Math.max(0, Math.min(text.length, Math.floor((elapsed / 1000) * perSecond)));
  return text.slice(0, n);
}

/** What each line of a typed brief shows after `elapsed` ms: lines type one after another with a short pause between. */
export function typedLines(
  lines: readonly string[],
  elapsed: number,
  perSecond = 38,
  pause = 350,
): { shown: string[]; done: boolean } {
  let left = elapsed;
  const shown: string[] = [];
  for (const line of lines) {
    const take = (line.length / perSecond) * 1000;
    if (left <= 0) break;
    shown.push(typedPart(line, left, perSecond));
    left -= take + pause;
    if (left < 0) return { shown, done: false };
  }
  return { shown, done: shown.length === lines.length && left >= 0 };
}
