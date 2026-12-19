// Straight quotes in text that came from the server read as typed code; show them curly. A quote opens after a space, a bracket
// or the start of the text, and closes anywhere else; a lone apostrophe inside a word is the closing single quote.
export function curly(text: string): string {
  return text
    .replace(/(^|[\s([{—–-])"/g, "$1\u201C")
    .replace(/"/g, "\u201D")
    .replace(/(^|[\s([{—–-])'/g, "$1\u2018")
    .replace(/'/g, "\u2019");
}
