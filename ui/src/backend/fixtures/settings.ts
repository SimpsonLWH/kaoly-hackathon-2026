// The settings pages. Local preferences for this visit; nothing here reaches the API.

import { updateEvery } from "../store";
import { CONTACTS, OWNER, TEAMMATES } from "./people";

type Args = Record<string, unknown>;
type Answer = (args: Args) => unknown;

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-19T09:00:00Z");
const ago = (days: number) => NOW - days * DAY;

const WORK_ACCOUNT = "conn_work";
const HOME_ACCOUNT = "conn_home";

const ACCOUNTS = [
  {
    _id: WORK_ACCOUNT,
    provider: "google",
    accountEmail: OWNER.email,
    status: "active",
    products: ["gmail", "calendar", "drive", "contacts"],
    missing: [],
    paused: [],
    area: "work",
    revoke: null,
    message: null,
  },
  {
    _id: HOME_ACCOUNT,
    provider: "google",
    accountEmail: "ash.thapa@gmail.com",
    status: "active",
    products: ["gmail", "calendar"],
    missing: ["drive", "contacts"],
    paused: [],
    area: "personal",
    revoke: null,
    message: null,
  },
];

const WORKDAY = (day: number) => ({ day, start: "09:00", end: "17:30" });

const PREFS_WORK = {
  workingHours: [1, 2, 3, 4, 5].map(WORKDAY),
  hardLimit: false,
  bufferMinutes: 10,
  minNoticeHours: 4,
  maxMeetingHours: 5,
  maxBackToBack: 3,
  breakMinutes: 15,
  dayShaping: "consolidate",
  rules: [
    { kind: "lunch", strength: "avoid", days: [1, 2, 3, 4, 5], start: "12:30", end: "13:30" },
    { kind: "focus", strength: "prefer", days: [2, 4], start: "09:00", end: "11:00", label: "Deep work" },
    { kind: "no_meetings", strength: "never", days: [5], start: "15:00", end: "17:30" },
  ],
  proposalCount: 3,
  proposalDays: 7,
  conferencing: { provider: "video", when: "with_guests" },
  other: "Keep Monday mornings for the team standup.",
  busyCalendars: [
    { connection: WORK_ACCOUNT, calendarId: OWNER.email },
    { connection: HOME_ACCOUNT, calendarId: "ash.thapa@gmail.com" },
  ],
  bookOn: { connection: WORK_ACCOUNT, calendarId: OWNER.email },
  copyAssistant: true,
  startStyle: "half_hour",
  optionGapMinutes: 60,
};

const PREFS_PERSONAL = {
  ...PREFS_WORK,
  workingHours: [
    { day: 1, start: "18:00", end: "21:00" },
    { day: 3, start: "18:00", end: "21:00" },
    { day: 6, start: "10:00", end: "16:00" },
  ],
  maxMeetingHours: 3,
  rules: [{ kind: "commute", strength: "avoid", days: [1, 3], start: "17:30", end: "18:15" }],
  conferencing: { provider: "none", when: "with_guests" },
  other: "",
  bookOn: { connection: HOME_ACCOUNT, calendarId: "ash.thapa@gmail.com" },
  startStyle: "any",
};

// Everyone the owner knows, by address: teammates, contacts and the accountant.
const KNOWN = [
  ...TEAMMATES.filter((t) => t.userId !== OWNER._id).map((t) => ({ name: t.name, email: t.email, relationship: "Teammate" })),
  ...CONTACTS.map((c) => ({ name: c.name, email: c.email, relationship: c.relationship })),
];

const asked = (args: Args) => new Set(((args.emails as string[] | undefined) ?? []).map((e) => e.toLowerCase()));

export const QUERIES: Record<string, Answer> = {
  // You, with the time zone and language Settings > General shows.
  "users:me": () => ({ ...OWNER, timezone: "Europe/Paris", language: "auto" }),

  // Connected accounts and how mail reading is going.
  "connections:list": () => ACCOUNTS,
  "connections:unconfirmedCleanups": () => [],
  "mailHealth:mine": () => ({ state: "working", lastPollAt: NOW - 3 * 60 * 1000, staleJobs: 0, exhaustedJobs: 0 }),

  // Invites.
  "referrals:overview": () => ({
    enabled: true,
    link: "https://kaoly-brevane.vercel.app/i/ash-7KQ2",
    counts: { invited: 4, sent: 1, signedUp: 2, active: 1 },
    people: [
      { who: "lena.k@gmail.com", state: "active", via: "invite", at: ago(21) },
      { who: "sam.ortiz@outlook.com", state: "signedUp", via: "link", at: ago(9) },
      { who: "priya.n@gmail.com", state: "signedUp", via: "invite", at: ago(4) },
      { who: "david.chen@icloud.com", state: "sent", via: "invite", at: ago(1) },
    ],
    creditMicro: 10_000_000,
  }),
  "referrals:suggest": () => [
    { email: "noor.haddad@gmail.com", name: "Noor Haddad", relationship: "friend" },
    { email: "tom.walsh@gmail.com", name: "Tom Walsh", relationship: null },
  ],

  // How a new chat starts.
  "approvalDefaults:get": () => ({
    ownThreads: "auto",
    createdThreads: "balanced",
    trustedContactsOnly: "balanced",
    someoneNotTrusted: "strict",
  }),

  // Email and notifications.
  "emailSettings:get": () => ({
    showDrafts: true,
    signNew: true,
    signReplies: false,
    signOff: "{agent}, {owner}'s assistant",
    copiedAs: "agent",
    signatureStyle: "rich",
    ownSignature: false,
    showAvatar: true,
    mailClient: "gmail",
  }),
  "notificationSettings:get": () => ({
    brief: { time: "07:30", days: [1, 2, 3, 4, 5] },
    briefContents: ["calendar", "deadlines", "open_loops", "email"],
    importantKinds: ["clients", "invoices", "travel"],
    checkIns: { enabled: true, cadence: "weekly", topics: ["quotes", "the safeguard plan"] },
    quiet: { start: "22:00", end: "07:00" },
    email: true,
    costAlerts: true,
    autowork: { mailReplies: true, meetingPrep: true, routineResults: true, followupDrafts: false },
    alerts: {
      threshold: "important",
      channels: { watch: ["app"], important: ["app", "email"], urgent: ["app", "text"] },
      emailFallback: true,
      approvalChannel: ["app"],
      schedulingChannel: ["app", "email"],
    },
    undo: null,
  }),

  // What your assistant may do on its own.
  // Every outward action waits for your approval on Home, so sending is "Ask" only; the rest is not built for Brévane.
  "canDo:actions": () => [
    { id: "send-email", available: true, levels: ["ask"], level: "ask" },
    { id: "reply", available: false, levels: ["ask", "trusted", "do"], level: "ask" },
    { id: "create-event", available: false, levels: ["ask", "do"], level: "ask" },
    { id: "edit-drive", available: false, levels: ["ask", "do"], level: "ask" },
    { id: "tidy-mail", available: false, levels: ["ask", "do"], level: "ask" },
  ],
  "canDo:locked": () => [
    { id: "money", title: "Spending money" },
    { id: "delete", title: "Deleting anything" },
    { id: "invites", title: "Answering invites and changing or cancelling events" },
    { id: "settings", title: "Changing your settings, connections or what I remember" },
    { id: "share", title: "Sharing a file with anyone outside" },
    { id: "stranger", title: "Writing to someone you've never emailed" },
  ],
  // Answered live from /api/feed (backend/live-voice.ts).
  "canDo:onItsOwn": () => [],

  // What it remembers and how it sounds.
  "memoryNotes:list": () => [
    { id: "note_1", kind: "preference", text: "Quotes are in euros, excluding VAT, with the source of each line.", createdAt: ago(40) },
    { id: "note_2", kind: "fact", text: "Brévane has two branches: Paris (Gennevilliers) and Lyon (Vénissieux).", createdAt: ago(30) },
    { id: "note_3", kind: "rule", text: "Never send a quote to a customer before Ash approves it.", createdAt: ago(18) },
  ],
  "memorySettings:getPaused": () => false,
  "memorySettings:getPersonalitySettings": () => ({ personality: "direct", customText: null, customMaxChars: 500 }),

  // People you trust.
  "trustedLists:list": () => [
    {
      name: "Brévane team",
      addresses: TEAMMATES.filter((t) => t.userId !== OWNER._id).map((t) => t.email),
      domains: ["brevane.fr"],
      agentKeys: [],
      mode: "skip",
      updatedAt: ago(12),
    },
    {
      name: "Clients",
      addresses: CONTACTS.map((c) => c.email),
      domains: [],
      agentKeys: [],
      mode: "known",
      updatedAt: ago(5),
    },
  ],

  // Scheduling.
  "calendarPrefs:list": () => [
    { connection: WORK_ACCOUNT, calendarId: OWNER.email, name: "Ash Thapa", primary: true, on: true },
    { connection: WORK_ACCOUNT, calendarId: "team@brevane.fr", name: "Brévane team", primary: false, on: true },
    { connection: HOME_ACCOUNT, calendarId: "ash.thapa@gmail.com", name: "Personal", primary: true, on: true },
    { connection: HOME_ACCOUNT, calendarId: "family@group.calendar.google.com", name: "Family", primary: false, on: false },
  ],
  "schedulingPrefs:getAll": () => ({ work: PREFS_WORK, personal: PREFS_PERSONAL }),
  "schedulingPrefs:getZones": () => ({
    home: "Europe/Paris",
    trips: [{ label: "Lyon branch", zone: "Europe/Paris", start: "2027-03-08", end: "2027-03-12" }],
  }),

  // The people the owner knows.
  "people:names": (args) => KNOWN.filter((p) => asked(args).has(p.email)).map(({ email, name }) => ({ email, name })),
  "people:relationships": (args) =>
    KNOWN.filter((p) => asked(args).has(p.email)).map(({ email, relationship }) => ({ email, relationship })),
  "people:search": (args) => {
    const q = String(args.q ?? "").toLowerCase();
    return KNOWN.filter((p) => p.name.toLowerCase().includes(q) || p.email.includes(q));
  },

  // Saved logins.
  "savedLogins:list": () => [
    { origin: "https://app.xero.com", createdAt: ago(60), lastUsedAt: ago(2), lastFailedAt: null },
    { origin: "https://www.tesco.com", createdAt: ago(45), lastUsedAt: ago(6), lastFailedAt: null },
    { origin: "https://www.ryanair.com", createdAt: ago(10), lastUsedAt: null, lastFailedAt: ago(9) },
  ],
};

export const LISTS: Record<string, (args: Args) => unknown[]> = {};

type Named = { name: string };
type Note = { id: string };

// Local writes for this visit: the lists on screen change at once, and a reload brings the fixtures back.
export const WRITES: Record<string, Answer> = {
  // Names and the picture show on screen only; the API and Tom's messages keep the name Tom.
  "assistantNames:setAgentName": (args) => {
    updateEvery("assistantNames:get", (v) => ({ ...(v as object), agentName: String(args.name ?? "").trim() || "Brévane AI team" }));
    return null;
  },
  "assistantNames:setCallName": (args) => {
    updateEvery("assistantNames:get", (v) => ({ ...(v as object), callName: String(args.name ?? "").trim() || "Ash" }));
    return null;
  },
  "yourPemble:setCharacter": (args) => {
    updateEvery("yourPemble:get", (v) => ({ ...(v as object), character: args.character }));
    return null;
  },
  "memoryNotes:add": (args) => {
    const note = { id: `note_${Date.now()}`, kind: "fact", text: String(args.text ?? "").trim(), createdAt: Date.now() };
    updateEvery("memoryNotes:list", (v) => [...((v as Note[]) ?? []), note]);
    return note.id;
  },
  "memoryNotes:remove": (args) => {
    updateEvery("memoryNotes:list", (v) => ((v as Note[]) ?? []).filter((n) => n.id !== args.id));
    return null;
  },
  "trustedLists:save": (args) => {
    const list = { ...args, updatedAt: Date.now() } as unknown as Named;
    updateEvery("trustedLists:list", (v) => {
      const all = (v as Named[]) ?? [];
      return all.some((l) => l.name === list.name) ? all.map((l) => (l.name === list.name ? list : l)) : [...all, list];
    });
    return null;
  },
  "trustedLists:remove": (args) => {
    updateEvery("trustedLists:list", (v) => ((v as Named[]) ?? []).filter((l) => l.name !== args.name));
    return null;
  },
};
