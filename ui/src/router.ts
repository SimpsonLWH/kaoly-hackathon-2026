import { useSyncExternalStore } from "react";
import { extraRedirect, routeEnabled, settingsLanding } from "./features";
import type { PowersTab } from "./powers-types";

// Pages: Threads (/, your main thread), a new thread (/new), a thread (/job/<id>), For you,
// Powers, Wiki (/wiki, or /wiki/<page>), Team, Library and its content pages, and Settings (/settings,
// or /settings/<section>). Old addresses (/jobs, /activity, /threads) land on Threads, and the reference's own addresses
// (refAlias) land on our page for them, keeping their own address as the older ones do. The server serves
// the app at each, so a reload or a shared link lands in the right place.

// The content screens (content-*.tsx): Library, Docs, Decks, Recordings, People, Notifications, Logs.
export type ContentSection = "library" | "docs" | "decks" | "recordings" | "people" | "notifications" | "logs";

// Settings pages, each with its own address (the sections Split has). The
// older addresses stay valid: settings.tsx maps them to the page they now belong to.
export const SETTINGS_SECTIONS = [
  "general",
  "you",
  "connected-accounts",
  "email",
  "notifications",
  "privacy",
  "trusted-contacts",
  "scheduling",
  "credentials",
  "plan",
  "delete-account",
  "invite",
  "agent",
  "reach",
  "appearance",
  "shared",
  "team",
  "sharing",
  "briefings",
  "permissions",
  "contacts",
  "group-texting",
  "logins",
  "keys",
  "billing",
  "apps",
  "trusted",
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** The pages inside the Team area; the overview is the area's own address. */
export type TeamTab = "integrations" | "members" | "chats" | "files" | "logs" | "billing" | "settings";

export type Route =
  | { name: "home" }
  // Three screens that the live app shows only at a moment of its own: the public front door, the
  // sign-in screen and the first-run flow. Each has a plain address here so its UI stays reachable.
  | { name: "welcome" }
  | { name: "sign-in" }
  | { name: "onboarding" }
  | { name: "new" }
  | { name: "team"; tab?: TeamTab }
  | { name: "team-account"; id: string }
  | { name: "team-activity"; id: string }
  | { name: "inbox" }
  | { name: "you" }
  | { name: "settings"; section?: SettingsSection }
  | { name: "wiki"; slug?: string }
  | { name: "foryou" }
  | { name: "briefing"; id: string }
  | { name: "powers"; tab: PowersTab }
  | { name: "routine"; id: string }
  | { name: "routine-tools"; id: string }
  | { name: "routine-advanced"; id: string }
  | { name: "routine-help" }
  | { name: "content"; section: ContentSection; id?: string }
  | { name: "job"; id: string }
  | { name: "notfound" };

// The reference's own addresses for pages we have under another address, so a link copied from there lands on the same
// page here (specs/2026-11-10-2310-exact-screen-set.md).
const REF_SETTINGS: Record<string, SettingsSection> = {
  "email-threads": "email",
  "privacy-and-access": "privacy",
  "assistant/personality": "agent",
  capabilities: "agent",
  "texting-groups": "group-texting",
};

function refAlias(path: string): Route | null {
  const p = path.replace(/\/$/, "");
  if (p === "/approvals" || p === "/approvals/history") return { name: "inbox" };
  if (p === "/for-you") return { name: "foryou" };
  if (p === "/assistant") return { name: "home" };
  if (p === "/assistant/new") return { name: "new" };
  if (p === "/assistant/settings") return { name: "settings", section: "agent" };
  const thread = /^\/assistant\/([A-Za-z0-9_-]{1,64})$/.exec(p);
  if (thread?.[1]) return { name: "job", id: thread[1] };
  if (p === "/about-you" || p === "/about-you/profile") return { name: "you" };
  if (p === "/about-you/memories") return { name: "wiki" };
  if (p === "/powers/shared-with-me") return { name: "powers", tab: "shared" };
  if (p === "/integrations" || p === "/settings/integrations") return { name: "powers", tab: "integrations" };
  if (p === "/skills") return { name: "powers", tab: "skills" };
  if (p === "/routines/help") return { name: "routine-help" };
  const routine = /^\/routines\/([A-Za-z0-9_-]{1,64})$/.exec(p);
  if (routine?.[1]) return { name: "routine", id: routine[1] };
  const settings = /^\/settings\/([a-z-]+(?:\/[a-z-]+)?)$/.exec(p);
  const section = settings?.[1] ? REF_SETTINGS[settings[1]] : undefined;
  return section ? { name: "settings", section } : null;
}

export function parse(path: string): Route {
  const alias = refAlias(path);
  if (alias) return alias;
  const job = /^\/job\/([A-Za-z0-9_-]{1,64})\/?$/.exec(path);
  if (job?.[1]) return { name: "job", id: job[1] };
  const wiki = /^\/wiki(?:\/((?:people\/|profile\/|projects\/)?[a-z0-9-]{1,60}))?\/?$/.exec(path);
  if (wiki) return wiki[1] ? { name: "wiki", slug: wiki[1] } : { name: "wiki" };
  // /search is Home with the search overlay open (palette.tsx opens it).
  if (/^\/(jobs|activity|threads|search)\/?$/.test(path)) return { name: "home" };
  if (/^\/new\/?$/.test(path)) return { name: "new" };
  if (/^\/welcome\/?$/.test(path)) return { name: "welcome" };
  if (/^\/sign-in\/?$/.test(path)) return { name: "sign-in" };
  if (/^\/onboarding\/?$/.test(path)) return { name: "onboarding" };
  if (/^\/team\/?$/.test(path)) return { name: "team" };
  // One shared team account's access screen: /team/accounts/<account id>.
  const teamAccount = /^\/team\/accounts\/([A-Za-z0-9_-]{1,64})\/?$/.exec(path);
  if (teamAccount?.[1]) return { name: "team-account", id: teamAccount[1] };
  // Everything that happened on one team: /team/activity/<team id>.
  const teamActivity = /^\/team\/activity\/([A-Za-z0-9_-]{1,64})\/?$/.exec(path);
  if (teamActivity?.[1]) return { name: "team-activity", id: teamActivity[1] };
  const teamTab = /^\/team\/(integrations|members|chats|files|logs|billing|settings)\/?$/.exec(path);
  if (teamTab?.[1]) return { name: "team", tab: teamTab[1] as TeamTab };
  if (/^\/inbox\/?$/.test(path)) return { name: "inbox" };
  if (/^\/you\/?$/.test(path)) return { name: "you" };
  if (/^\/foryou\/?$/.test(path)) return { name: "foryou" };
  const briefing = /^\/briefing\/([0-9a-f-]{36})\/?$/.exec(path);
  if (briefing?.[1]) return { name: "briefing", id: briefing[1] };
  const content = /^\/(library|docs|decks|recordings|people|notifications|logs)(?:\/([A-Za-z0-9_-]{1,64}))?\/?$/.exec(
    path,
  );
  if (content)
    return content[2]
      ? { name: "content", section: content[1] as ContentSection, id: content[2] }
      : { name: "content", section: content[1] as ContentSection };
  const settings = /^\/settings(?:\/([a-z-]+))?\/?$/.exec(path);
  if (settings) {
    const known = (SETTINGS_SECTIONS as readonly string[]).includes(settings[1] ?? "");
    if (settings[1] && !known) return { name: "notfound" };
    return known ? { name: "settings", section: settings[1] as SettingsSection } : { name: "settings" };
  }
  if (/^\/powers\/routines\/help\/?$/.test(path)) return { name: "routine-help" };
  const advanced = /^\/powers\/routines\/([A-Za-z0-9_-]{1,64})\/advanced\/?$/.exec(path);
  if (advanced?.[1]) return { name: "routine-advanced", id: advanced[1] };
  const tools = /^\/powers\/routines\/([A-Za-z0-9_-]{1,64})\/tools\/?$/.exec(path);
  if (tools?.[1]) return { name: "routine-tools", id: tools[1] };
  const routine = /^\/powers\/routines\/([A-Za-z0-9_-]{1,64})\/?$/.exec(path);
  if (routine?.[1]) return { name: "routine", id: routine[1] };
  // There is no Library tab under Powers: the old /powers/library address lands on Explore, which
  // lists the same stock routines.
  if (/^\/powers\/library\/?$/.test(path)) return { name: "powers", tab: "explore" };
  const powers = /^\/powers(?:\/(mine|routines|skills|bundles|integrations|shared|explore))?\/?$/.exec(path);
  if (powers) return { name: "powers", tab: (powers[1] as PowersTab | undefined) ?? "mine" };
  // The bare address, the sign-in return page (shown over Threads) and the built page's own file open Threads.
  if (/^\/?$/.test(path) || path === "/connect" || path === "/index.html") return { name: "home" };
  return { name: "notfound" };
}

export function href(route: Route): string {
  if (route.name === "home") return "/";
  if (route.name === "notfound") return "/not-found";
  if (route.name === "job") return `/job/${route.id}`;
  if (route.name === "wiki") return route.slug ? `/wiki/${route.slug}` : "/wiki";
  if (route.name === "settings") return route.section ? `/settings/${route.section}` : "/settings";
  if (route.name === "team") return route.tab ? `/team/${route.tab}` : "/team";
  if (route.name === "powers") return `/powers/${route.tab}`;
  if (route.name === "routine") return `/powers/routines/${route.id}`;
  if (route.name === "routine-tools") return `/powers/routines/${route.id}/tools`;
  if (route.name === "routine-help") return "/powers/routines/help";
  if (route.name === "routine-advanced") return `/powers/routines/${route.id}/advanced`;
  if (route.name === "team-account") return `/team/accounts/${route.id}`;
  if (route.name === "team-activity") return `/team/activity/${route.id}`;
  if (route.name === "briefing") return `/briefing/${route.id}`;
  if (route.name === "content") return route.id ? `/${route.section}/${route.id}` : `/${route.section}`;
  return `/${route.name}`;
}

/** The page to show for an address: a page whose feature is off (features.ts) lands on Threads. */
export function resolve(path: string): Route {
  return landable(settingsLanding(parse(path)));
}

/** An extra screen (features.ts extraRedirect) lands on its nearest reference screen; a page whose feature is off, on Threads. */
function landable(route: Route): Route {
  const target = extraRedirect(route) ?? route;
  return routeEnabled(target) ? target : { name: "home" };
}

/** Where sign-in brings you back to: the page this address shows, as the app's own path. Anything that
 * isn't one of the app's pages (another site, a full address, a hidden page) comes back to Threads. */
export function returnPath(path: string): string {
  const route = resolve(path);
  return route.name === "notfound" ? "/" : href(route);
}

/** The page for the address bar, which also changes to that page's own address (a hidden page's becomes /). */
function landOn(path: string): Route {
  const route = resolve(path);
  if (href(route) !== path && href(parse(path)) !== href(route)) history.replaceState(null, "", href(route));
  return route;
}

const listeners = new Set<() => void>();
let current = landOn(location.pathname);
window.addEventListener("popstate", () => {
  current = landOn(location.pathname);
  for (const l of listeners) l();
});

export function go(to: Route) {
  const route = landable(settingsLanding(to));
  const next = href(route);
  if (next !== location.pathname) history.pushState(null, "", next);
  current = route;
  for (const l of listeners) l();
}

/** Clicking the page you're on: nothing to push. */
// A composer prefill for the next page that opens (New routine opens a new thread with "Create a routine that").
const PREFILL_KEY = "split-prefill";
export function rememberPrefill(text: string) {
  try {
    sessionStorage.setItem(PREFILL_KEY, text);
  } catch {
    // Private windows can refuse storage; the composer just opens empty.
  }
}
/** Reads and clears the prefill once. */
export function takePrefill(): string {
  try {
    const text = sessionStorage.getItem(PREFILL_KEY) ?? "";
    sessionStorage.removeItem(PREFILL_KEY);
    return text;
  } catch {
    return "";
  }
}

export function goIfNew(route: Route) {
  if (href(route) !== href(current)) go(route);
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
