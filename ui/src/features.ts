import type { Route } from "./router";

// What the app shows. A feature appears only once something real sits behind it (docs/product/DECISIONS.md:
// "Screens with nothing behind them yet are hidden"). Turning one on is a one-word change in its own file in
// feature-switches/ (export const on = true;), made in the same PR as its backend. The code for hidden screens stays in
// the repo, unreachable. features.generated.ts (FEATURES and ENABLED) is written from those files by pnpm modules:sync.

import { FEATURES as ALL_FEATURES, ENABLED as SWITCHED_ON } from "./features.generated";

export const FEATURES = ALL_FEATURES;

export type Feature = (typeof FEATURES)[number];

/** The one list of what is switched on, from feature-switches/. */
export const ENABLED: readonly Feature[] = SWITCHED_ON;

const on = new Set<Feature>(ENABLED);

/** Turns a feature on for this page load only. The landing's demo uses it to show the agent's name in its mock app. */
export function switchOnHere(feature: Feature): void {
  on.add(feature);
}

/** Turns a feature off for this page load only. The landing's demo uses it so its mock app makes no server calls. */
export function switchOffHere(feature: Feature): void {
  on.delete(feature);
}

export function enabled(feature: Feature): boolean {
  return on.has(feature);
}

/** The feature a page needs; pages whose feature is off land on Threads instead. */
export function routeFeature(route: Route): Feature {
  switch (route.name) {
    case "home":
    case "new":
    case "job":
    case "notfound":
    // The front door, sign-in and first-run screens ride with Threads, so they are always reachable.
    case "welcome":
    case "sign-in":
    case "onboarding":
      return "threads";
    case "foryou":
      return "for-you";
    // The briefing page reads convex/briefPage.ts (backend flag briefings.page).
    case "briefing":
      return "briefings";
    case "powers":
    case "routine":
    case "routine-advanced":
    case "routine-help":
      return "powers";
    case "routine-tools":
      return "routine-tools";
    case "wiki":
      return "wiki";
    case "team":
    case "team-account":
    case "team-activity":
      return "team";
    case "inbox":
      return "inbox";
    case "you":
      return "profile";
    case "content":
      if (route.section === "logs") return "logs";
      // Notifications are the Inbox's own tab, live. Docs, decks and recordings still call the old server; only Library and People are live.
      if (route.section === "notifications") return "inbox";
      return route.section === "library" || route.section === "people" ? "library" : "content-items";
    // Connected accounts holds the Connect buttons, so while the rest of Settings is hidden (it still calls the
    // old server) that one page opens on its own, behind the Google switch.
    case "settings":
      if (route.section === "permissions" && !enabled("settings")) return "tool-permissions";
      return route.section === "connected-accounts" && !enabled("settings") ? "google-connections" : "settings";
  }
}

export function routeEnabled(route: Route): boolean {
  return enabled(routeFeature(route)) && extraRedirect(route) === null;
}

/** Settings pages the reference has no page for: Theme, What your Pemble shared, Team, Contacts, Apps (also /settings/apps) and Invite. */
export const EXTRA_SETTINGS: ReadonlySet<string> = new Set([
  "appearance",
  "shared",
  "team",
  "contacts",
  "reach",
  "apps",
  "invite",
]);

/** Our extra screens are off (`extra-screens`, ui.extraScreens): true while they stay hidden. */
export function extrasHidden(): boolean {
  return !enabled("extra-screens");
}

/** While our extra screens are hidden, the nearest reference screen for one of them; null for every other page. */
export function extraRedirect(route: Route): Route | null {
  if (!extrasHidden()) return null;
  switch (route.name) {
    case "powers":
      return route.tab === "bundles" ? { name: "powers", tab: "mine" } : null;
    case "routine-help":
      return { name: "powers", tab: "routines" };
    case "team":
      return route.tab === "chats" || route.tab === "files" ? { name: "team" } : null;
    case "team-account":
      return { name: "team", tab: "integrations" };
    case "team-activity":
      return { name: "team", tab: "logs" };
    // The reference's record of what was done, and its notifications, are both the approvals page (our Inbox).
    case "content":
      return route.section === "notifications" || route.section === "logs" ? { name: "inbox" } : null;
    case "settings":
      return route.section && EXTRA_SETTINGS.has(route.section) ? { name: "settings" } : null;
    default:
      return null;
  }
}

/** While Settings is hidden, a bare Settings address, or one whose section isn't known, opens Connected accounts when that
 * page is on (the router drops an unknown section to a bare settings route). Known sections stay as they are. */
export function settingsLanding(route: Route): Route {
  if (route.name === "settings" && !route.section && !enabled("settings") && enabled("google-connections")) {
    return { name: "settings", section: "connected-accounts" };
  }
  return route;
}
