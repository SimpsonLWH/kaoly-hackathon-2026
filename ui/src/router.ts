import { useSyncExternalStore } from "react";
import { extraRedirect, routeEnabled, settingsLanding } from "./features";

// Pages: Threads (/, your main thread), a new thread (/new), a thread (/job/<id>), For you,
// Powers, Wiki (/wiki, or /wiki/<page>), Team, Library and its content pages, and Settings (/settings,
// or /settings/<section>). Old addresses (/jobs, /activity, /threads) land on Threads, and the reference's own addresses
// (refAlias) land on our page for them, keeping their own address as the older ones do. The server serves
// the app at each, so a reload or a shared link lands in the right place.

// The content screens (content-*.tsx): Library, Docs, Decks, Recordings, People, Notifications, Logs.
export type ContentSection = "docs" | "decks" | "recordings" | "notifications" | "logs";

// Settings pages, each with its own address (the sections Split has). The
// older addresses stay valid: settings.tsx maps them to the page they now belong to.
export const SETTINGS_SECTIONS = [
  "general",
  "connected-accounts",
  "email",
  "notifications",
  "privacy",
  "trusted-contacts",
  "scheduling",
  "credentials",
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
  "apps",
  "trusted",
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** The pages inside the Team area; the overview is the area's own address. */
export type TeamTab = "org" | "members" | "chats" | "files" | "logs" | "settings";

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
  // One AI employee's page: /team/employee/<employee id>.
  | { name: "team-employee"; id: string }
  | { name: "inbox" }
  | { name: "settings"; section?: SettingsSection }
  | { name: "wiki"; slug?: string }
  | { name: "content"; section: ContentSection; id?: string }
  | { name: "job"; id: string }
  | { name: "quotes-waiting" }
  | { name: "terrain" }
  | { name: "billing-check" }
  | { name: "hire-vote" }
  // A document an AI employee wrote: /docs/wd_<name>.
  | { name: "work-doc"; id: string }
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
  if (p === "/assistant") return { name: "home" };
  if (p === "/assistant/new") return { name: "new" };
  if (p === "/assistant/settings") return { name: "settings", section: "agent" };
  const thread = /^\/assistant\/([A-Za-z0-9_-]{1,64})$/.exec(p);
  if (thread?.[1]) return { name: "job", id: thread[1] };
  if (p === "/about-you/memories") return { name: "wiki" };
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
  if (/^\/quotes\/waiting\/?$/.test(path)) return { name: "quotes-waiting" };
  if (/^\/terrain\/?$/.test(path)) return { name: "terrain" };
  if (/^\/billing\/check\/?$/.test(path)) return { name: "billing-check" };
  // The bare address opens the app's home, as /home does. The old front door and sign-in addresses land there too.
  // The bare address is the team overview (the app's home); /home is the chat home with the threads list.
  if (/^\/?$/.test(path)) return { name: "team" };
  if (/^\/(welcome|sign-in)\/?$/.test(path)) return { name: "team" };
  if (/^\/home\/?$/.test(path)) return { name: "home" };
  if (/^\/onboarding\/?$/.test(path)) return { name: "onboarding" };
  if (/^\/team\/?$/.test(path)) return { name: "team" };
  // One shared team account's access screen: /team/accounts/<account id>.
  const teamAccount = /^\/team\/accounts\/([A-Za-z0-9_-]{1,64})\/?$/.exec(path);
  if (teamAccount?.[1]) return { name: "team-account", id: teamAccount[1] };
  // Everything that happened on one team: /team/activity/<team id>.
  const teamActivity = /^\/team\/activity\/([A-Za-z0-9_-]{1,64})\/?$/.exec(path);
  if (teamActivity?.[1]) return { name: "team-activity", id: teamActivity[1] };
  const teamEmployee = /^\/team\/employee\/(emp_[a-z]+_\d{2})\/?$/.exec(path);
  if (teamEmployee?.[1]) return { name: "team-employee", id: teamEmployee[1] };
  const teamTab = /^\/team\/(org|members|chats|files|logs|settings)\/?$/.exec(path);
  if (teamTab?.[1]) return { name: "team", tab: teamTab[1] as TeamTab };
  if (/^\/inbox\/?$/.test(path)) return { name: "inbox" };
  if (/^\/hire\/vote\/?$/.test(path)) return { name: "hire-vote" };
  const workDoc = /^\/docs\/(wd_[a-z0-9_]{1,60})\/?$/.exec(path);
  if (workDoc?.[1]) return { name: "work-doc", id: workDoc[1] };
  const content = /^\/(docs|decks|recordings|notifications|logs)(?:\/([A-Za-z0-9_-]{1,64}))?\/?$/.exec(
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
  // The bare address, the sign-in return page (shown over Threads) and the built page's own file open Threads.
  if (path === "/connect" || path === "/index.html") return { name: "home" };
  return { name: "notfound" };
}

export function href(route: Route): string {
  if (route.name === "home") return "/home";
  if (route.name === "notfound") return "/not-found";
  if (route.name === "quotes-waiting") return "/quotes/waiting";
  if (route.name === "terrain") return "/terrain";
  if (route.name === "job") return `/job/${route.id}`;
  if (route.name === "billing-check") return "/billing/check";
  if (route.name === "hire-vote") return "/hire/vote";
  if (route.name === "work-doc") return `/docs/${route.id}`;
  if (route.name === "wiki") return route.slug ? `/wiki/${route.slug}` : "/wiki";
  if (route.name === "settings") return route.section ? `/settings/${route.section}` : "/settings";
  if (route.name === "team") return route.tab ? `/team/${route.tab}` : "/";
  if (route.name === "team-account") return `/team/accounts/${route.id}`;
  if (route.name === "team-activity") return `/team/activity/${route.id}`;
  if (route.name === "team-employee") return `/team/employee/${route.id}`;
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
  return route.name === "notfound" ? "/home" : href(route);
}

/** The page for the address bar, which also changes to that page's own address (a hidden page's becomes /). */
function landOn(path: string): Route {
  const route = resolve(path);
  if (href(route) !== path && href(parse(path)) !== href(route)) history.replaceState(null, "", href(route));
  return route;
}

if (/^\/(welcome|sign-in)\/?$/.test(location.pathname)) history.replaceState(null, "", "/");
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
