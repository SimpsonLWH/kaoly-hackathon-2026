// How an approval card shows the exact input (docs/specs/step-1-assistant.md, section 7; prompt-injection spec,
// layer D): the bytes shown are the bytes sent. Characters that disguise text become visible marks instead of
// being removed, right-to-left letters are fenced off so they can't reorder what's around them, long values
// collapse to their start and end, and look-alike letters in an address are shown in their xn-- form.

/** A run of plain text; one character shown as its code point (a line break also breaks the line); or a run
 * of right-to-left letters, shown isolated and marked. */
export type Segment = { text: string } | { mark: string; newline?: true } | { rtl: string };

// Invisible, formatting, private, unassigned and separator characters: every default-ignorable character,
// controls, format characters (bidi controls among them), private-use and unassigned code points, lone
// surrogates, and line and paragraph separators. Property escapes, so new Unicode versions come along.
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{Zl}\p{Zp}]/u;
const SPACE_LIKE = /\p{Zs}/u;
const COMBINING = /\p{M}/u;
const GRAPHEMES = new Intl.Segmenter("en", { granularity: "grapheme" });
// Letters written right to left: every letter in the blocks Unicode sets aside for right-to-left scripts
// (Hebrew, Arabic, Syriac, Thaana, N'Ko and the rest, and the historic ones such as Old Hungarian), so a
// script added later in those blocks is covered too. Digits and punctuation keep their own direction.
const RTL_BLOCKS: readonly [number, number][] = [
  [0x0590, 0x08ff],
  [0xfb1d, 0xfdff],
  [0xfe70, 0xfefe],
  [0x10800, 0x10fff],
  [0x1e800, 0x1efff],
];
// Blank-looking characters that are neither of the above: the braille blank and the object replacement.
const BLANKS = new Set(["\u2800", "\uFFFC"]);

/** How a line break is treated: `mark` shows every one as a mark (a value that must be one line, such as an address or
 * a subject), `plain` leaves ordinary line breaks alone (a message body, where a break is just a break). Every other
 * control and separator character is marked either way. */
export type Newlines = "mark" | "plain";

function disguising(ch: string, newlines: Newlines = "mark"): boolean {
  // Ordinary whitespace is shown as it is, with no mark (owner, 4 Nov): a tab, and a line break in a body. A line break inside a
  // one-line value (To, Cc, Bcc, a subject) keeps its mark, since it can hide a second address. Every invisible or look-alike
  // character below still gets its mark.
  if (ch === "\t") return false;
  if (ch === "\n") return newlines === "mark";
  if (INVISIBLE.test(ch) || BLANKS.has(ch)) return true;
  // Every space but the plain one: no-break, en, em, thin, hair, ideographic and the rest.
  return ch !== " " && SPACE_LIKE.test(ch);
}

const codePoint = (ch: string) => `U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;
const isRtl = (ch: string) => {
  const cp = ch.codePointAt(0) ?? 0;
  return /\p{L}/u.test(ch) && RTL_BLOCKS.some(([from, to]) => cp >= from && cp <= to);
};

type Piece = { kind: "text" | "rtl"; text: string } | { kind: "mark"; mark: string; newline?: true };

function markOf(ch: string): Piece {
  return ch === "\n" ? { kind: "mark", mark: codePoint(ch), newline: true } : { kind: "mark", mark: codePoint(ch) };
}

/** The text as segments, every disguising character a visible mark. Combining marks show as marks wherever
 * the same letters could be written another way (`é` and `e` + U+0301 never look alike), and nothing is
 * normalised. Spaces at the very end show as marks too, unless `atEnd` is false (a piece cut from the middle
 * or start). `strict` marks every character outside ASCII, for the real form of an address. */
export function segments(
  text: string,
  { atEnd = true, strict = false, newlines = "mark" }: { atEnd?: boolean; strict?: boolean; newlines?: Newlines } = {},
): Segment[] {
  // Whole user-perceived characters, so letters that join into one glyph (Hangul jamo, a letter and its
  // accents, a joined emoji) are judged together.
  const clusters = Array.from(GRAPHEMES.segment(text), ({ segment }) => Array.from(segment));
  // Plain spaces at the end are plain too (owner, 4 Nov); `atEnd` stays for callers that cut a value in the middle.
  void atEnd;
  const trailing = clusters.length;

  const pieces: Piece[] = [];
  clusters.forEach((chars, at) => {
    const [base = "", ...rest] = chars;
    const cluster = chars.join("");
    // A Windows line break is one ordinary break where breaks are plain.
    if (newlines === "plain" && cluster === "\r\n") {
      pieces.push({ kind: "text", text: "\n" });
      return;
    }
    const baseless = COMBINING.test(base);
    const plainBase = !baseless && !disguising(base, newlines) && !(strict && base > "\u007F") && at < trailing;
    // A cluster that normalises differently has a twin that looks the same (`é` and `e` + U+0301, 가 and
    // ᄀ + ᅡ): show its parts. So do stacks of marks, and marks that are invisible themselves.
    const reshapes = cluster.normalize("NFC") !== cluster;
    const stacked = rest.filter((c) => COMBINING.test(c)).length > 2;
    if (plainBase && !reshapes && !stacked && !strict && !rest.some((c) => disguising(c, newlines))) {
      pieces.push({ kind: isRtl(base) ? "rtl" : "text", text: cluster });
      return;
    }
    if (!plainBase || base.normalize("NFC") !== base) pieces.push(markOf(base));
    else pieces.push({ kind: isRtl(base) ? "rtl" : "text", text: base });
    // The rest: a mark each, except an ordinary character that keeps its own shape (the next emoji in a
    // joined sequence).
    for (const c of rest) {
      const ordinary = !reshapes && !stacked && !strict && !disguising(c, newlines) && !COMBINING.test(c);
      pieces.push(ordinary ? { kind: "text", text: c } : markOf(c));
    }
  });

  // Join neighbours of a kind, and let a right-to-left run carry on over the plain spaces between its words.
  const out: Segment[] = [];
  for (let k = 0; k < pieces.length; k++) {
    const p = pieces[k] as Piece;
    const last = out[out.length - 1];
    if (p.kind === "mark") {
      out.push(p.newline ? { mark: p.mark, newline: true } : { mark: p.mark });
    } else if (p.kind === "rtl" && last && "rtl" in last) {
      last.rtl += p.text;
    } else if (p.kind === "text" && last && "rtl" in last && p.text === " " && pieces[k + 1]?.kind === "rtl") {
      last.rtl += " ";
    } else if (p.kind === "text" && last && "text" in last) {
      last.text += p.text;
    } else {
      out.push(p.kind === "rtl" ? { rtl: p.text } : { text: p.text });
    }
  }
  return out;
}

/** How many marks and fenced runs a piece of text would show. */
export function markCount(text: string, options?: { atEnd?: boolean; newlines?: Newlines }): number {
  return segments(text, options).filter((s) => !("text" in s)).length;
}

export function hasDisguise(text: string): boolean {
  return markCount(text) > 0;
}

/** Lines in a value: one more than its line breaks. */
export function lineCount(text: string): number {
  return text.split("\n").length;
}

/** Values longer than this collapse. */
export const COLLAPSE_AT = 300;
const HEAD = 140;
const TAIL = 80;
/** Values with more lines than this collapse too, however short: a column of line breaks would push
 * Approve and Reject out of reach. */
export const COLLAPSE_LINES = 12;
const HEAD_LINES = 6;
const TAIL_LINES = 4;

/** How far a cut may move to land on a space. */
const WORD_SNAP = 8;

/** A long value's start and end, its length in characters, and how many marks the hidden middle holds; null
 * when the value shows in full. */
export function collapsed(
  text: string,
  at = COLLAPSE_AT,
  newlines: Newlines = "mark",
): { start: string; end: string; length: number; hiddenMarks: number } | null {
  const chars = Array.from(text);
  const breaks = chars.flatMap((c, i) => (c === "\n" ? [i] : []));
  const tooLong = chars.length > at;
  const tooTall = breaks.length + 1 > COLLAPSE_LINES;
  if (!tooLong && !tooTall) return null;
  let head = tooLong ? Math.min(HEAD, Math.floor((at * HEAD) / COLLAPSE_AT)) : chars.length;
  let tail = tooLong ? Math.min(TAIL, Math.floor((at * TAIL) / COLLAPSE_AT)) : chars.length;
  if (tooTall) {
    // The first lines, each line break included, and the last lines.
    head = Math.min(head, (breaks[HEAD_LINES - 1] ?? 0) + 1);
    tail = Math.min(tail, chars.length - ((breaks[breaks.length - TAIL_LINES] ?? 0) + 1));
  }
  if (tooLong) {
    // The cuts fall on a space when one is close, so a word is not split ("at mos ..."). Only ever shows less, never more.
    // The window is a quarter of the cut at most, so a small `at` is never cut down to a character or none.
    const headSnap = Math.min(WORD_SNAP, head >> 2);
    const tailSnap = Math.min(WORD_SNAP, tail >> 2);
    for (let i = head; i > Math.max(0, head - headSnap); i--) {
      if (/\s/.test(chars[i] ?? "")) {
        head = i;
        break;
      }
    }
    for (let j = chars.length - tail; j < Math.min(chars.length, chars.length - tail + tailSnap); j++) {
      if (/\s/.test(chars[j - 1] ?? "")) {
        tail = chars.length - j;
        break;
      }
    }
  }
  return {
    start: chars.slice(0, head).join(""),
    end: chars.slice(chars.length - tail).join(""),
    length: chars.length,
    hiddenMarks: markCount(chars.slice(head, chars.length - tail).join(""), { atEnd: false, newlines }),
  };
}

/** What a mark says on the card, in plain words (the owner's choice). Its code, such as U+202E, is the
 * mark's hover text. */
export function markWords(mark: string): string {
  const ch = String.fromCodePoint(Number.parseInt(mark.slice(2), 16));
  if (ch === "\n") return "line break";
  if (ch === "\t") return "tab";
  if (ch === " " || SPACE_LIKE.test(ch)) return "space";
  if (ch === String.fromCodePoint(0x200d)) return "invisible join";
  if (COMBINING.test(ch)) return "separate accent";
  return "hidden character";
}

function asciiHost(host: string): string | null {
  try {
    return new URL(`https://${host}`).hostname;
  } catch {
    return null;
  }
}

const nonAscii = (text: string) => Array.from(text).some((ch) => (ch.codePointAt(0) ?? 0) > 0x7f);

/** Something in a value that isn't what it looks like: an address or link with letters outside ASCII
 * (`really` is its real form, to be drawn strictly), or a link whose host is hidden behind a name and an @
 * (`really` is where it goes). */
export type LookAlike = { kind: "letters" | "elsewhere"; written: string; really: string };

function trimEnd(run: string): string {
  let url = run;
  const unopened = (close: string, open: string) =>
    url.endsWith(close) && url.split(close).length > url.split(open).length;
  while (/[.,;:!?]$/.test(url) || unopened(")", "(") || unopened("]", "[")) url = url.slice(0, -1);
  return url;
}

/** Every address and link anywhere in a value that isn't what it looks like, each once. */
export function lookAlikes(value: string): LookAlike[] {
  const found = new Map<string, LookAlike>();
  const add = (l: LookAlike) => found.set(`${l.kind} ${l.written}`, l);
  // A link runs to the next space or quote, brackets and all: a browser reads `https://a.com(x)@b.com/` as
  // going to b.com, so the whole run is what gets parsed. Only closing punctuation it didn't open is left off.
  for (const [run] of value.matchAll(/https?:\/\/[^\s<>"']+/giu)) {
    const url = trimEnd(run);
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      continue;
    }
    if (parsed.username || parsed.password) add({ kind: "elsewhere", written: url, really: parsed.hostname });
    else if (nonAscii(url)) add({ kind: "letters", written: url, really: parsed.href });
  }
  for (const [mail] of value.matchAll(/[^\s<>"'(),;:/[\]@]+@[^\s<>"'(),;:/[\]@]+/gu)) {
    if (!nonAscii(mail)) continue;
    const at = mail.lastIndexOf("@");
    const host = asciiHost(mail.slice(at + 1));
    add({ kind: "letters", written: mail, really: host ? `${mail.slice(0, at)}@${host}` : mail });
  }
  return [...found.values()];
}

/** The keys whose value is one line: a break in one of these is always marked, since a value that runs on to a second line
 * could pass for another field of the card. Anything else (a message body, a note) shows its breaks as breaks. */
const ONE_LINE_KEYS = new Set([
  "to",
  "cc",
  "bcc",
  "from",
  "reply_to",
  "replyto",
  "subject",
  "title",
  "name",
  "email",
  "address",
  "url",
  "link",
  "recipient",
  "recipients",
  "attendees",
  "guests",
  "location",
  "phone",
  "start",
  "start_time",
  "end",
  "end_time",
  "date",
  "time",
]);

/** The keys that hold a message's text, where a break is just a break. Any key not named here marks its breaks, so a
 * field that was never expected to run onto a second line can't pass for another line of the card. */
export const BODY_KEYS = new Set([
  "body",
  "text",
  "message",
  "content",
  "description",
  "notes",
  "note",
  "html",
  "details",
  "instructions",
]);

export function newlinesFor(key: string | undefined): Newlines {
  return key === undefined || BODY_KEYS.has(key.toLowerCase()) ? "plain" : "mark";
}

/** A key that may be shown as an ordinary label: one of the well-known words a message or event is made of. Any other key
 * stays boxed and inert, so it can't pass for the card's own wording ("Already approved"). */
export function plainLabel(key: string): string | null {
  const known = ONE_LINE_KEYS.has(key.toLowerCase()) || BODY_KEYS.has(key.toLowerCase());
  if (!known || !/^[A-Za-z][A-Za-z0-9_ -]{0,30}$/.test(key)) return null;
  const words = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Splits segments into paragraphs at blank lines. A single break stays a break inside its paragraph. */
export function paragraphs(segs: Segment[]): Segment[][] {
  const out: Segment[][] = [[]];
  for (const seg of segs) {
    if (!("text" in seg)) {
      (out[out.length - 1] as Segment[]).push(seg);
      continue;
    }
    const parts = seg.text.split(/\n{2,}/);
    parts.forEach((part, i) => {
      if (i > 0) out.push([]);
      if (part !== "") (out[out.length - 1] as Segment[]).push({ text: part });
    });
  }
  return out.filter((p) => p.length > 0);
}
