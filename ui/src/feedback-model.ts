// Pure helpers for the Send feedback box: what a screenshot may be, and the words said before anything is sent.
// The server checks the same limits again (convex/feedback.ts).

export const MAX_TEXT = 4000;
export const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024;
export const SCREENSHOT_TYPES = ["image/png", "image/jpeg"] as const;

/** A plain reason the screenshot can't be sent, or null. */
export function screenshotProblem(file: { type: string; size: number }): string | null {
  if (!(SCREENSHOT_TYPES as readonly string[]).includes(file.type)) return "The screenshot has to be a PNG or JPEG.";
  if (file.size > MAX_SCREENSHOT_BYTES) return "The screenshot is too big. Keep it under 3 MB.";
  return null;
}

/** A plain reason the feedback can't be sent yet, or null. */
export function feedbackProblem(text: string): string | null {
  if (text.trim().length === 0) return "Write a few words first.";
  if (text.trim().length > MAX_TEXT) return `Keep it under ${MAX_TEXT} characters.`;
  return null;
}
