// What the server takes as an attachment (convex/attachments.ts, docs/specs/step-1-assistant.md "Attachments in chat"):
// a picture (PNG, JPEG, GIF, WebP) up to 5 MB or a PDF up to 10 MB. The server reads the real type from the bytes; this
// checks the browser's claim first, so a file that can't go never waits to be refused.

const IMAGES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const MB = 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * MB;
export const MAX_FILE_BYTES = 10 * MB;

// Excel and Word files: said by name, because they are the ones people try and a PDF export of them works.
const OFFICE_NAME = /\.(xlsx?|xlsm|docx?|docm|numbers|pages|ods|odt)$/i;
const OFFICE_TYPE = /(spreadsheetml|wordprocessingml|ms-excel|msword|opendocument\.(spreadsheet|text))/i;

/** One plain line for a file that can't be attached, or null when it can. */
export function fileProblem(file: { name: string; type: string; size: number }): string | null {
  if (isPaste(file)) return pasteProblem(file);
  const type = file.type.toLowerCase();
  const image = IMAGES.has(type);
  if (type === "image/heic" || type === "image/heif") return "Send it as a JPEG or PNG.";
  if (!image && type !== "application/pdf" && (OFFICE_NAME.test(file.name) || OFFICE_TYPE.test(type)))
    return "I can't read Excel or Word files yet. Export it to PDF and attach that.";
  if (!image && type !== "application/pdf") return "I can read pictures (PNG, JPEG, GIF, WebP) and PDFs.";
  const limit = image ? MAX_IMAGE_BYTES : MAX_FILE_BYTES;
  if (file.size > limit)
    return image
      ? `That picture is too big (the limit is ${limit / MB} MB). Send a smaller one.`
      : `That PDF is too big (the limit is ${limit / MB} MB). Send a smaller export, or just the pages that matter.`;
  if (file.size === 0) return "That file is empty.";
  return null;
}

// A long paste (docs/specs/step-1-assistant.md, "Attachments in chat", pasted text): text over the composer's limit becomes a file
// the app sends with ?paste=1. Only this path makes one; a .txt picked or dropped is refused as before.
export const PASTE_NAME = "Pasted text";
export const PASTE_MAX_CHARS = 200_000;
const pasted = new WeakMap<object, number>();

/** The pasted text as a file, remembered as a paste (its length is what the limits count). */
export function pastedFile(text: string): File {
  const file = new File([text], PASTE_NAME, { type: "text/plain" });
  pasted.set(file, text.length);
  return file;
}

/** True for a file made by pastedFile. */
export const isPaste = (file: object): boolean => pasted.has(file);

/** One plain line for a paste that is too long to attach, or null. */
export function pasteProblem(file: object): string | null {
  const chars = pasted.get(file);
  return chars !== undefined && chars > PASTE_MAX_CHARS
    ? "That paste is too long. Save it as a PDF and attach that."
    : null;
}
