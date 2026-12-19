// What /v1/assistant returns, as the apps read it (apple/LiveCore/LiveModels.swift). Every field the
// server may leave out is optional.

export type JobStatus =
  | "waiting"
  | "on-mac"
  | "working"
  | "needs-approval"
  | "done"
  | "declined"
  | "discarded"
  | "failed"
  | "stopped";
export type SessionStatus = "planning" | "working" | "merging" | "waiting" | "done" | "failed";
export type PartStatus = JobStatus | "no-mac";
export type Decision = "start" | "decline" | "go" | "cancel" | "keep" | "discard";

export interface Dashboard {
  mac?: { name?: string; online?: boolean } | null;
  jobs?: { id: string; text?: string; status?: JobStatus; sessionId?: string; from?: string; updatedAt?: number }[];
  needsYou?: NeedsYou[];
  me?: string;
  // The name the agent calls the person (chosen, else sign-in, else the email's first word), and
  // the sign-in email. Menus and greetings use these; `me` stays the @mention handle.
  myName?: string;
  /** What the person asked to be called (Settings > Your AI employee), when they set one; greetings use it before the sign-in first name. */
  callName?: string;
  myEmail?: string | null;
  people?: string[];
  /** Handle to the name to show for each person (chosen in Settings, else sign-in first name, else
   * the email's first word). `me`, `people` and message authors are handles; show `names[h] ?? h`. */
  names?: Record<string, string>;
  sessions?: SessionSummary[];
  decisions?: { sessionId: string; question?: string; job?: string; startedBy?: string; at?: number }[];
  admin?: boolean;
}

export interface NeedsYou {
  jobId: string;
  text?: string;
  from?: string;
  sessionId?: string;
  at?: number;
  waiting?: { stage?: "request" | "plan" | "result"; busy?: boolean; summary?: string; preview?: string };
  decisions?: Decision[];
  needs?: string[];
  changes?: boolean;
}

export interface SessionSummary {
  id: string;
  text?: string;
  status?: SessionStatus;
  startedBy?: string;
  updatedAt?: number;
}

export interface Session {
  id: string;
  startedBy?: string;
  text?: string;
  members?: string[];
  status?: SessionStatus;
  /** What the run is on now, in plain words, for the "still working" line (convex/lib/stepWords.ts). */
  step?: string;
  messages?: Message[];
  parts?: Part[];
  result?: string;
  send?: { summary?: string; text?: string; status?: "proposed" | "asked"; jobId?: string } | null;
  decision?: { person: string; question: string; status?: "open" | "answered" } | null;
  activity?: {
    partId: string;
    person: string;
    summary: string;
    steps?: { at?: number; tool: string; target: string; outcome: string }[];
  }[];
  /** The caller's own settings for this job. */
  settings?: AgentSettings;
  /** Replies to offer under the latest answer, as one-tap chips. Optional: the server adds it. */
  suggestedReplies?: string[];
  library?: LibraryItem[];
  /** Put away from the job lists; either person can bring it back. */
  archived?: boolean;
  me?: string;
  /** Handle to the name to show, for members, authors and parts' people (read fresh each time). */
  names?: Record<string, string>;
  createdAt?: number;
  updatedAt?: number;
}

export interface Message {
  id: string;
  author: string;
  /** The name of another person who wrote this in a shared thread; the label then comes from here, not from `names`. */
  authorName?: string;
  /** In a shared thread, the name of the AI employee that wrote this reply (its owner's name when not yours). */
  agentLabel?: string;
  kind?: "said" | "plan" | "result" | "note";
  text: string;
  at?: number;
  /** The app a person's message was sent from. */
  via?: "phone" | "mac" | "web";
  /** Set on a message this page sent that the server hasn't returned yet. */
  pending?: boolean;
  /** Still being written: the answer so far. It loses this flag once it's finished. */
  draft?: boolean;
  /** A reply that stopped or failed before it finished: what it got to (maybe nothing), marked as such. */
  unfinished?: boolean;
  /** An unfinished reply the owner stopped themselves (Stop), not one that failed. */
  stopped?: boolean;
  /** With `stopped`: what the run recorded when it stopped, such as "Sent: none." (convex/lib/stopOutcome.ts). */
  stopOutcome?: string;
  /** Sent while the run's reply was being saved: it waits for that run to end (run-engine spec, section 7). */
  queued?: boolean;
  attachments?: Attachment[];
  /** How long the agent worked on this answer, in milliseconds. Optional: the server adds it. */
  workedMs?: number;
  /** What the agent read to write this answer. Optional: the server adds it. */
  sources?: MessageSource[];
}

/** A source the agent used for an answer, shown as a chip under it. */
export interface MessageSource {
  title: string;
  url?: string;
}

/** A file uploaded with a message (CHAT-CONTRACT.md §2). */
export interface Attachment {
  id: string;
  name: string;
  type: string;
  size: number;
}

export interface Part {
  id: string;
  person: string;
  ask?: string;
  status?: PartStatus;
  jobId?: string;
  result?: string;
  message?: string;
  superseded?: boolean;
  /** Where the part runs: on the owner's Mac or their cloud computer. Absent until it starts. */
  body?: "mac" | "cloud";
  /** Owner only: the page the agent is on while it works in a browser. */
  browser?: PartBrowser;
  /** Owner only: a login the agent can't do, waiting for its owner. */
  signIn?: SignIn;
  /** The card shows the picture only: no Take control, because this browser has no way to hand the page over yet. */
  viewOnly?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

// The agent (AGENT-CONTRACT.md): each person's identity, wiki and memory.

export type Personality = "direct" | "warm" | "concise" | "playful" | "formal" | "custom";
export type Colour = "teal" | "indigo" | "amber" | "rose" | "green" | "slate";

export interface AgentIdentity {
  name: string;
  colour: Colour;
  character: "bean" | "otter" | "bird" | "owl" | "bear" | "fox" | "seal" | "robot";
  initials: string;
  personality: Personality;
  customPersonality: string;
  signOff: string;
  signOffPreview: string;
  voice: string;
  ownerName: string;
  onlyOwnAddresses: boolean;
  ownAddresses: string[];
  updatedAt: number;
}

export interface WikiFact {
  key: string;
  value: string;
}

export interface WikiSource {
  label: string;
  ref: string;
  kind?: "mail" | "calendar" | "file";
  subject?: string;
  sender?: string;
  date?: string;
}

export interface WikiSection {
  id: string;
  heading: string;
  markdown: string;
  sources: WikiSource[];
  manual: boolean;
  /** Folded under its heading until opened (the wiki's Technical details). */
  collapsed?: boolean;
}

export interface WikiPageSummary {
  slug: string;
  title: string;
  summary: string;
  parent: string | null;
  updatedAt: number;
}

export interface WikiPage extends WikiPageSummary {
  facts: WikiFact[];
  sections: WikiSection[];
  linksOut: string[];
  linksHere: string[];
  /** The page's blocks as the raw editor needs them (id and version each), only when the whole page has loaded. */
  raw?: { id: string; version: number; text: string }[];
}

// The team's knowledge (/v1/assistant/knowledge). Every item says whose agent it came from.
export type ClaimConfidence = "high" | "medium" | "low";
export type ClaimSourceKind = "mail" | "calendar" | "chat";

export interface TeamClaim {
  id: string;
  ownerId: string;
  subject: string;
  text: string;
  confidence: ClaimConfidence;
  observedAt: number;
  sourceKind: ClaimSourceKind;
  sourceRef: string;
  from: string;
  mine: boolean;
}

// One teammate's version of a person or project page.
export interface TeamPageVersion {
  ownerId: string;
  from: string;
  mine: boolean;
  page: WikiPage;
}

export interface TeamPage {
  slug: string;
  versions: TeamPageVersion[];
  claims: TeamClaim[];
}

export interface KnowledgeHit {
  ownerId: string;
  kind: string;
  ref: string;
  text: string;
  score: number;
  from: string;
  mine: boolean;
}

export interface GraphNode {
  id: string;
  kind: "team" | "member" | "person" | "project" | "client" | "topic";
  label: string;
  ownerId?: string;
  slug?: string;
  mine?: boolean;
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: "member" | "owns" | "works-on" | "link" | "claim" | "company";
  count?: number;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface WikiUpdate {
  id: string;
  at: number;
  page: string;
  pageTitle: string;
  section: string | null;
  what: string;
  why: string;
  source: string;
  sources?: WikiSource[];
}

export interface DiffLine {
  op: "same" | "add" | "del";
  text: string;
}

export interface Memory {
  id: string;
  text: string;
  scope: string;
  source: string;
  createdAt: number;
}

// Settings (SETTINGS-CONTRACT.md): one document in sections, as GET /v1/assistant/settings returns it.

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export type Mode = "auto" | "balanced" | "strict";
export type ThreadLevel = "mute" | "all" | "mentions";
export type Kind = "approvals" | "briefings" | "failures" | "mentions";
export type Channel = "inApp" | "email" | "push";

export interface HoursWindow {
  days: Weekday[];
  /** "HH:MM" on a 24-hour clock. */
  start: string;
  /** "HH:MM", or "24:00" for the end of the day. */
  end: string;
}

export interface StandingRule {
  kind: "avoid" | "prefer" | "never";
  days: Weekday[];
  from: string;
  to: string;
  note: string;
}

export interface Scheduling {
  calendars: { mode: "all" | "chosen"; ids: string[] };
  hours: { windows: HoursWindow[]; hardLimit: { start: string; end: string } };
  dayShape: "consolidate" | "spread";
  bufferMin: number;
  maxMeetingHours: number | null;
  maxBackToBackHours: number;
  breakMin: number;
  proposals: {
    minNoticeHours: number;
    choices: number;
    preferDifferentDays: boolean;
    startStyle: "times" | "ranges";
    gapMin: number;
  };
  ccAgent: boolean;
  conferencing: { provider: "none" | "google-meet" | "zoom" | "teams" | "custom"; customLink: string | null };
  rules: StandingRule[];
}

export interface Settings {
  general: { timeZone: string; language: string; showTeamTab: boolean };
  email: { showDrafts: boolean; signNew: boolean; signReplies: boolean; signOff: string; copiedAs: "agent" | "owner" };
  notifications: Record<Kind, Record<Channel, boolean>>;
  permissions: { oneToOne: Mode; group: "creator" | "trusted" | "untrusted" };
  scheduling: Scheduling;
  // Follow-up alerts, and how long a waiting part waits before the one reminder.
  reminders: { followUps: boolean; cadence: "1h" | "4h" | "1d" };
}

type DeepPartial<T> = T extends unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
/** Any part of the settings, at any depth. Lists are sent whole. */
export type SettingsPatch = { [K in keyof Settings]?: DeepPartial<Settings[K]> };

export interface TrustedContact {
  id: string;
  email: string;
  name: string;
  relationship: string;
  createdAt: number;
}

export interface PartBrowser {
  url: string;
  title: string;
  /** When the latest screenshot was taken (epoch ms). Changes when there's a new one. */
  shotAt: number;
  control: "agent" | "you";
  activity?: string;
}

export interface SignIn {
  site: string;
  expiresAt: number;
  state: "open" | "done" | "expired" | "cancelled";
}

export type AgentMode = "auto" | "balanced" | "strict";

export interface AgentSettings {
  mode: AgentMode;
  instructions: string;
}

/** A page or file this job used. Only pages have a url; files are shown but not opened here. */
export interface LibraryItem {
  kind: "page" | "file";
  title: string;
  url?: string;
  fileId?: string;
  at: number;
}

/** A teammate's agent working on this owner's things: one card, one plain line (GET /v1/assistant/presence). */
export interface PresenceItem {
  id: string;
  actor: { id: string; name: string; character: string };
  line: string;
  startedAt: number;
}
