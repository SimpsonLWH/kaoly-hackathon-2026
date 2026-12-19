// "What Split can use here": the tools a thread's run is shown, as a short list by app. Pure, so it can be tested.

export type ToolClass = "read" | "draft" | "act";
export type ToolSeen = { name: string; apiName: string; class: ToolClass; title?: string };

export type InventoryRow = {
  /** The app's name: Gmail, Calendar, the magic browser. */
  app: string;
  /** What it can do, in plain words ("search your email"), by kind. */
  reads: string[];
  drafts: string[];
  acts: string[];
};

const APP_NAME: Record<string, string> = {
  gmail: "Gmail",
  calendar: "Calendar",
  drive: "Drive",
  docs: "Docs",
  sheets: "Sheets",
  contacts: "Contacts",
  web: "The web",
  browser: "Magic browser",
  memory: "Memory",
  ask: "Questions",
  voice: "Voice",
  proactive: "Check-ins",
  routine: "Routines",
  mail: "Mail",
  connections: "Connected accounts",
  subagent: "Helpers",
  userinfo: "About you",
  profile: "Your profile",
  scheduling: "Scheduling",
  reminder: "Reminders",
  people: "People",
  goals: "Goals",
  wiki: "Company brain",
  webhook: "Webhooks",
};

const words = (text: string) =>
  text
    .replace(/[_.]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A tool name is `<app>.<action>`; anything else is listed under its own words. */
function split(name: string): { app: string; action: string } {
  const dot = name.indexOf(".");
  if (dot <= 0) return { app: capital(words(name)), action: "use" };
  const key = name.slice(0, dot);
  return { app: APP_NAME[key] ?? capital(words(key)), action: words(name.slice(dot + 1)) };
}

/** The tools grouped by app, apps in the order they first appear. */
export function inventoryRows(tools: ToolSeen[]): InventoryRow[] {
  const rows = new Map<string, InventoryRow>();
  for (const tool of tools) {
    const { app, action: fallback } = split(tool.name);
    const action = tool.title ?? fallback;
    const row = rows.get(app) ?? { app, reads: [], drafts: [], acts: [] };
    const list = tool.class === "read" ? row.reads : tool.class === "draft" ? row.drafts : row.acts;
    if (!list.includes(action)) list.push(action);
    rows.set(app, row);
  }
  return [...rows.values()];
}

const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** One line under an app, in outcome words: what Kaoly can do on its own, and what waits for your Go. */
export function inventoryLine(row: InventoryRow): string {
  const alone = [...row.reads, ...row.drafts];
  const parts: string[] = [];
  if (alone.length) parts.push(`Can ${list(alone)}`);
  if (row.acts.length) parts.push(`Asks you first to ${list(row.acts)}`);
  return parts.join(". ");
}
