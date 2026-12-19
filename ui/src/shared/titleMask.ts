// A thread is named after the first message, and the name sits in the sidebar for anyone looking at the screen. Number runs that look like a card,
// an account or a code, and long mixed letter-and-digit tokens that look like a key, are hidden in it. The message itself is untouched.
// A run of six or more digits with nothing between them, or card-style groups (4-4-4-4, 4-4-4, 4-6-5), so dates and years survive.
const NUMBER_RUN = /\b\d{6,}\b|\b\d{4}([ -])\d{4}\1\d{4}(?:\1\d{4})?\b|\b\d{4}([ -])\d{6}\2\d{5}\b/g;
// 32 or more characters of letters and digits with at most two dashes or underscores, so a slug or a file name is not taken for a key.
const KEY_LIKE =
  /\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])(?![A-Za-z0-9]*(?:[-_][A-Za-z0-9]*){3})[A-Za-z0-9_-]{32,}\b/g;

import { withoutBidi } from "./bidiText";

export function maskedTitle(text: string): string {
  return withoutBidi(text).replace(NUMBER_RUN, "••••").replace(KEY_LIKE, "••••");
}
