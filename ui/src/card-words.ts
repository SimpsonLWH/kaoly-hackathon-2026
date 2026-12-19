// The plain words an approval card uses for the well-known parts of an act's input. The words are ours: a key or value that is in
// these tables is drawn as the table's words, and anything else (a key the model made up, a value outside the list) stays boxed
// and inert, so only text we wrote can read as the card's own wording. Step 1 spec, section 7.

/** Top-level keys drawn as a plain label. */
const KEY_LABEL: Record<string, string> = {
  to: "To",
  cc: "Cc",
  bcc: "Bcc",
  subject: "Subject",
  body: "Message",
  text: "Message",
  action: "What to do",
  current: "Reminder now",
  was: "Due now",
  message: "Message",
  content: "Message",
  notes: "Notes",
  note: "Note",
  details: "Details",
  description: "Description",
  name: "Name",
  title: "Title",
  summary: "Title",
  instructions: "Instructions",
  tools: "What it can use",
  mode: "Before it acts",
  delivery_channels: "Where the result goes",
  only_if_something: "Only when there is something to tell you",
  run_days: "Runs on",
  run_times: "At",
  deliver_at_time: "Arrives at",
  title_words: "Event titles with",
  attendees: "Guests",
  addAttendees: "Adding guests",
  removeAttendees: "Removing guests",
  account_scope: "Accounts",
  change_summary: "What changes",
  start: "Starts",
  end: "Ends",
  location: "Where",
  date: "Date",
  time: "Time",
  timeZone: "Time zone",
  zone: "Time zone",
  phone: "Phone",
  email: "Email",
  label: "Label",
  labels: "Labels",
  reason: "Reason",
  settings_json: "Settings",
  // What the server puts in place of an id (convex/lib/cardInput.ts).
  account: "Account",
  routine: "Routine",
};

/** Keys with nothing for the owner to read: a version number, and the account handle (the server draws the account itself, as "account"). */
const HIDDEN_KEYS = new Set(["expected_version", "connectionId", "reminderId"]);

/** Keys that hold an id of a mail, a thread, an event, a calendar or a file: the owner never reads one. Hidden whenever the card also says in words what the item is
 * (NAMING_KEYS); a card with no such words keeps the id, so it never loses what it acts on. */
export const ID_KEYS = new Set([
  "messageId",
  "threadId",
  "eventId",
  "calendarId",
  "fileId",
  "documentId",
  "spreadsheetId",
  "draftId",
]);
export const NAMING_KEYS = new Set([
  "to",
  "subject",
  "the email",
  "the file",
  "the event now",
  "title",
  "summary",
  "name",
  "start",
]);

/** The words for a fixed set of values, per key. */
const VALUE_WORDS: Record<string, Record<string, string>> = {
  action: { done: "Mark it done", cancel: "Cancel it", change: "Change it" },
  run_days: {
    sun: "Sunday",
    mon: "Monday",
    tue: "Tuesday",
    wed: "Wednesday",
    thu: "Thursday",
    fri: "Friday",
    sat: "Saturday",
  },
  delivery_channels: { inbox: "Your inbox", email: "Email", text: "Text message" },
  tools: {
    "calendar.list_events": "Read your calendar",
    "calendar.list": "Read your calendar",
    "calendar.read_event": "Read a calendar event",
    "calendar.create_event": "Add to your calendar",
    "calendar.update_event": "Change a calendar event",
    "calendar.cancel_event": "Cancel a calendar event",
    "calendar.respond_invite": "Answer an invitation",
    "gmail.search": "Search your mail",
    "gmail.read_thread": "Read a mail thread",
    "gmail.waiting": "Check what you are waiting on",
    "gmail.label": "Label your mail",
    "gmail.archive": "Archive mail",
    "gmail.trash": "Bin mail",
    "gmail.create_draft": "Write a draft",
    "gmail.reply": "Reply to mail",
    "gmail.send": "Send mail",
    "voice.draft": "Write in your voice",
    "contacts.search": "Look up people",
    "drive.search": "Search your files",
    "docs.read": "Read a document",
    "docs.create": "Create a document",
    "docs.append": "Add to a document",
    "sheets.read": "Read a spreadsheet",
    "sheets.create": "Create a spreadsheet",
    "sheets.append": "Add to a spreadsheet",
    "web.search": "Search the web",
    "web.read": "Read a web page",
    "memory.search": "Look in what it remembers",
    "memory.list": "Look in what it remembers",
    "people.team_search": "Ask around your team",
    "memory.save": "Remember something",
    "reminder.set": "Set a reminder",
    "reminder.update": "Change a reminder",
    "countdown.answer": "Set countdown reminders",
    "areas.label": "Save Work or Personal",
    "routine.output": "Show the result",
    "routine.history": "Look at earlier runs",
    "routine.check_back": "Check back later",
    "wiki.read": "Read the company brain",
    "wiki.edit": "Update the company brain",
    "people.team_sharing": "Change contact sharing",
    "wiki.page_claims": "Look through a page of the company brain",
    "wiki.share_page": "Share a page with your team",
  },
  mode: { auto: "Goes ahead on its own", ask_first: "Asks you first" },
};

export const keyLabel = (key: string): string | null =>
  Object.hasOwn(KEY_LABEL, key) ? (KEY_LABEL[key] ?? null) : null;
export const isHiddenKey = (key: string): boolean => HIDDEN_KEYS.has(key);

/** Our words for a value of a key, when it is one of the fixed values. */
export function valueWords(key: string, value: string): string | null {
  const words = Object.hasOwn(VALUE_WORDS, key) ? VALUE_WORDS[key] : undefined;
  if (words && Object.hasOwn(words, value)) return words[value] ?? null;
  // A tool we have no words for never shows its internal name.
  return key === "tools" ? "Another tool" : null;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** A date or a time of day (2026-11-05, 13:49) in words ("Thursday 5 November", "1:49 pm"), or null when the value is anything else. */
export function whenWords(key: string, value: string, now: Date = new Date()): string | null {
  if (key === "time") {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
    if (!m) return null;
    const h = Number(m[1]);
    return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
  }
  if (key === "date") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!m) return null;
    const day = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (day.getMonth() !== Number(m[2]) - 1) return null;
    // Always the written day: "Tomorrow" depends on the browser's zone, and a reminder fires in the owner's stored zone.
    const name = `${DAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}`;
    return day.getFullYear() === now.getFullYear() ? name : `${name} ${day.getFullYear()}`;
  }
  return null;
}
