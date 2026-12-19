import type { Integration } from "./powers-types";

// Settings → Connected Accounts: the accounts already connected, then the Google
// services, then a menu of every other app Split knows. All of it comes from the integrations catalog,
// so a row says "Connected" only when the server says so.

// The Google services shown as their own rows, with what each one gives the person.
export const GOOGLE_SERVICES: readonly { id: string; line: string }[] = [
  { id: "gmail", line: "Search and read your mail, and save drafts" },
  { id: "google-calendar", line: "See, add and change events on your calendar" },
  { id: "google-drive", line: "Search and read your documents" },
  { id: "google-contacts", line: "Search your contacts and add new ones" },
];

export interface ServiceRow {
  item: Integration;
  line: string;
  // "ready": an Enable button. "unavailable": shown, but it can't be turned on yet.
  state: "ready" | "unavailable";
}

export interface MenuApp {
  item: Integration;
  ready: boolean;
}

export interface AccountsView {
  connected: Integration[];
  services: ServiceRow[];
  menu: MenuApp[];
}

const GOOGLE_IDS = new Set(GOOGLE_SERVICES.map((s) => s.id));
const byName = (a: Integration, b: Integration) => a.name.localeCompare(b.name);

// Gmail and Calendar, when they come from convex/connections.ts instead of the integrations catalog.
export const OWN_GOOGLE = new Set(["gmail", "google-calendar"]);

// `ownGoogle`: Gmail and Calendar have their own section (GoogleConnections), so their catalog rows are left out.
export function accountsView(catalog: readonly Integration[], ownGoogle = false): AccountsView {
  const shown = ownGoogle ? catalog.filter((i) => !OWN_GOOGLE.has(i.id)) : catalog;
  const connected = shown.filter((i) => i.status === "connected").sort(byName);
  const byId = new Map(shown.map((i) => [i.id, i]));
  const services = GOOGLE_SERVICES.flatMap((s): ServiceRow[] => {
    const item = byId.get(s.id);
    if (!item || item.status === "connected") return [];
    return [{ item, line: s.line, state: item.status === "available" ? "ready" : "unavailable" }];
  });
  // Every other app: the ones that can connect now first (popular ones on top), then the rest.
  const menu = shown
    .filter((i) => i.status !== "connected" && !GOOGLE_IDS.has(i.id))
    .map((item) => ({ item, ready: item.status === "available" }))
    .sort(
      (a, b) =>
        Number(b.ready) - Number(a.ready) || Number(b.item.popular) - Number(a.item.popular) || byName(a.item, b.item),
    );
  return { connected, services, menu };
}
