// Small pure helpers for the content screens: times, durations, slide navigation and the
// version-conflict message. Kept apart from the screens so they can be tested.

import type { Comment } from "./content-types";

/** The comment with one reply taken out, after a discard. */
export function withoutReply(c: Comment, replyId: string): Comment {
  return { ...c, replies: (c.replies ?? []).filter((r) => r.id !== replyId) };
}

/** "1:05", or "1:02:09" for an hour or more. */
export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** "just now", "5 min ago", "3 hr ago", "2 days ago", or the date for older. */
export function timeAgo(at: number, now: number): string {
  const diff = Math.max(0, now - at);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return days === 1 ? "1 day ago" : `${days} days ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** Relative for the last day ("5 min ago"), otherwise "10 Nov, 07:53" (with the year when it is not this year). */
export function friendlyDate(at: number, now: number = Date.now(), locale?: string): string {
  if (now - at < 24 * 3_600_000 && now >= at) return timeAgo(at, now);
  const d = new Date(at);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  const day = d.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

/** A slide's bullets: one per line, blank lines dropped. */
export function bulletsOf(body: string): string[] {
  return body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** The slide to show after a key: clamped to the deck, never past either end. */
export function stepSlide(current: number, total: number, key: "next" | "prev" | "first" | "last"): number {
  if (total <= 0) return 0;
  const last = total - 1;
  if (key === "first") return 0;
  if (key === "last") return last;
  const next = key === "next" ? current + 1 : current - 1;
  return Math.min(last, Math.max(0, next));
}

/** What a save that lost to someone else's shows. */
export const STALE_MESSAGE =
  "Someone changed this since you opened it. Reload to see their changes, then add yours again.";

/** Words for a recording's state, as the list shows them. */
export function recordingStateLabel(status: string): string {
  switch (status) {
    case "recording":
      return "Recording";
    case "transcribing":
      return "Transcribing";
    case "ready":
      return "Ready";
    case "failed":
      return "Failed";
    default:
      return status;
  }
}
