// Pure helpers for the sidebar's badges: what the server sends (convex/sidebar.ts) and the words each badge is read as.

export interface SidebarData {
  sections: { routines: boolean };
  badges: { approvals: number; questions: number; unreadResults: number; routinesRunning: number };
  capped: boolean;
}

/** A count as a badge shows it: nothing at 0, the number itself, 99+ past ninety-nine (the same as the Inbox bell). */
export const badgeCount = (n: number): string | null => (n <= 0 ? null : n > 99 ? "99+" : String(n));

/** What the Powers badge is read as, or null when there is nothing to say. */
export function powersLabel(b: SidebarData["badges"]): string | null {
  const parts = [
    b.unreadResults > 0 &&
      `${b.unreadResults >= 99 ? "99+" : b.unreadResults} new ${b.unreadResults === 1 ? "result" : "results"}`,
    b.routinesRunning > 0 &&
      `${b.routinesRunning >= 99 ? "99+" : b.routinesRunning} ${b.routinesRunning === 1 ? "routine" : "routines"} running`,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}
