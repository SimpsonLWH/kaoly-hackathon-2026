import type { Route } from "../router";
import { api, convexClient } from "./backend";

// The web's own product events (docs/specs/analytics.md, 26.5): first-party, owner-scoped, from a fixed list, never text the owner wrote.
// Sending is fire and forget: a failure, a signed-out page or a build with no backend does nothing and says nothing, so analytics never
// breaks or slows a screen. The server drops anything off the list and keeps at most 60 events a minute per owner, so no
// care is needed here beyond not sending the same view twice.

export type Setting = "theme" | "personality" | "notifications" | "connections" | "memory" | "permissions" | "profile";
export type Screen = "home" | "thread" | "inbox" | "search" | "settings" | "wiki" | "routines" | "foryou";

type Sender = (name: string, props?: Record<string, string | number>) => void;

const send: Sender = (name, props) => {
  try {
    void convexClient()
      .mutation(api.analytics.track, props ? { name, props } : { name })
      .catch(() => undefined);
  } catch {
    // No backend in this build, or not signed in yet: nothing to record.
  }
};

let sender: Sender = send;

/** Tests swap the sender; null puts the real one back. */
export function setSenderForTests(fn: Sender | null) {
  sender = fn ?? send;
}

export const track = (name: string, props?: Record<string, string | number>) => sender(name, props);

/** The fixed word for a page, or null for one that isn't counted (Library, Team and the rest are not on the list). */
export function screenOf(route: Route): Screen | null {
  switch (route.name) {
    case "home":
    case "new":
      return "home";
    case "job":
      return "thread";
    case "inbox":
      return "inbox";
    case "settings":
    case "you":
      return "settings";
    case "wiki":
      return "wiki";
    case "powers":
    case "routine":
    case "routine-tools":
    case "routine-advanced":
    case "routine-help":
      return "routines";
    case "foryou":
    case "briefing":
      return "foryou";
    default:
      return null;
  }
}

/** A page opened. The same screen twice in a row (a thread to another thread, a tab to a tab) counts once. */
let lastScreen: Screen | null = null;
export function screenViewed(route: Route) {
  const screen = screenOf(route);
  if (screen === null || screen === lastScreen) return;
  lastScreen = screen;
  track("screen_viewed", { screen });
}
/** Signing out forgets where the last person was, so the next one's first page counts. */
export function forgetScreen() {
  lastScreen = null;
}

export const settingChanged = (setting: Setting) => track("setting_changed", { setting });
