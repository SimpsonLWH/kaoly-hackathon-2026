// The threads sidebar's width and collapse, kept per person in this browser. The approved reference is 304px
// by default (measured at 1440, its 1px edge included) and can be dragged from its right edge out to 420px; below 240 it doesn't go.

export const SIDEBAR_MIN = 240;
export const SIDEBAR_MAX = 420;
export const SIDEBAR_DEFAULT = 304;

/** The width the sidebar may take, rounded to whole pixels. */
export function clampSidebar(width: number): number {
  if (!Number.isFinite(width)) return SIDEBAR_DEFAULT;
  return Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, Math.round(width)));
}

const widthKey = (me: string | undefined) => `split-threads-width:${me ?? ""}`;
const collapsedKey = (me: string | undefined) => `split-threads-collapsed:${me ?? ""}`;

export function readSidebarWidth(me: string | undefined): number {
  try {
    const raw = localStorage.getItem(widthKey(me));
    return raw === null ? SIDEBAR_DEFAULT : clampSidebar(Number(raw));
  } catch {
    return SIDEBAR_DEFAULT;
  }
}

export function writeSidebarWidth(me: string | undefined, width: number): void {
  try {
    localStorage.setItem(widthKey(me), String(clampSidebar(width)));
  } catch {
    // Storage can be blocked; the width then lasts only for this page.
  }
}

export function readCollapsed(me: string | undefined): boolean {
  try {
    return localStorage.getItem(collapsedKey(me)) === "1";
  } catch {
    return false;
  }
}

export function writeCollapsed(me: string | undefined, collapsed: boolean): void {
  try {
    localStorage.setItem(collapsedKey(me), collapsed ? "1" : "0");
  } catch {
    // As above.
  }
}
