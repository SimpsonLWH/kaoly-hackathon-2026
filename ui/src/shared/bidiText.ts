// Text the owner types can carry characters that change how the text AROUND it is drawn: a right-to-left override reverses every word after it in a
// sidebar row, and a NUL shows as a replacement glyph. They are removed from thread titles and from the message text a page shows. The message
// stored is untouched. Controls are matched by property (Cc); the zero-width joiner and the variation selectors stay, because emoji sequences and
// some scripts need them.
const BIDI_AND_CONTROLS = /[\p{Cc}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;
const KEEP = new Set(["\n", "\r", "\t"]);

export function withoutBidi(text: string): string {
  return text.replace(BIDI_AND_CONTROLS, (c) => (KEEP.has(c) ? c : ""));
}
