// What the Powers routes return (POWERS-CONTRACT.md, Powers section). Text in runs, approvals and
// shared copies comes from mail, pages and Slack, so it is data: shown as text, never as HTML.

export type ToolName =
  | "mail.read"
  | "mail.draft"
  | "mail.send"
  | "calendar.read"
  | "calendar.book"
  | "slack.read"
  | "slack.post"
  | "wiki.read"
  | "wiki.write"
  | "doc.write"
  | "sheet.append"
  | "task.create"
  | "web.search"
  | "web.fetch";

export type ToolPolicy = "auto" | "ask" | "always-ask";
export type RoutineMode = "auto" | "human";

export interface Trigger {
  id: string;
  kind: string;
  config: Record<string, unknown>;
}

export type Step =
  | { id: string; kind: "ai"; prompt: string; tools: string[] }
  | { id: string; kind: "code"; transform: Record<string, unknown> }
  | { id: string; kind: "call"; routineId: string };

export interface Risk {
  code: string;
  message: string;
}

/** The fields a routine is saved with (the body of POST and PUT). */
export interface RoutineInput {
  name: string;
  goal: string;
  triggers: Trigger[];
  steps: Step[];
  tools: Record<string, ToolPolicy>;
  mode: RoutineMode;
  callable: string[];
}

export interface Routine extends RoutineInput {
  id: string;
  ownerId: string;
  enabled: boolean;
  version: number;
  source: { ownerId: string; id: string; version: number } | null;
  webhook: { path: string } | null;
  createdAt: string | number;
  updatedAt: string | number;
  spend30?: number;
  updateAvailable?: boolean;
  /** The tile's icon and colour, from the "Icon & color" editor. */
  look?: { icon: string; color: string };
}

export interface SaveResult {
  routine: Routine;
  risks: Risk[];
  webhookSecret?: string;
  webhookPath?: string;
}

export interface DraftRoutine extends RoutineInput {
  risks: Risk[];
}

export interface RoutineVersion {
  version: number;
  name: string;
  savedAt: string | number;
}

export type RunStatus = "running" | "waiting" | "done" | "failed";

export interface RunLogLine {
  at: string | number;
  text: string;
}

export interface Run {
  id: string;
  routineId: string;
  trigger?: string | null;
  dryRun: boolean;
  status: RunStatus;
  outputs: unknown[];
  log: RunLogLine[];
  spend: number;
  error: string | null;
  startedAt: string | number;
  endedAt: string | number | null;
  waitingOn: string[];
}

export interface RoutineDetail {
  routine: Routine;
  versions: RoutineVersion[];
  runs: Run[];
}

export type ApprovalStatus = "pending" | "allowed" | "rejected" | "dismissed";

export interface Approval {
  id: string;
  runId: string;
  routineId: string;
  tool: string;
  summary: string;
  reason: string;
  policy: ToolPolicy;
  status: ApprovalStatus;
  createdAt: string | number;
  decidedAt: string | number | null;
}

export interface SkillFile {
  path: string;
  bytes: number;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  body: string;
  files: SkillFile[];
  createdAt: string | number;
  updatedAt: string | number;
}

export interface Share {
  id: string;
  kind: "routine" | "skill" | "bundle";
  name: string;
  fromOwner: string;
  version: number;
  createdAt: string | number;
  // Bundles only: what installing it adds, by name.
  contents?: { routines: string[]; skills: string[] };
}

// A bundle as the apps see it: its items by name and id.
export interface Bundle {
  id: string;
  name: string;
  description: string;
  version: number;
  routines: { id: string; name: string }[];
  skills: { id: string; name: string }[];
  createdAt: string | number;
  updatedAt: string | number;
}

export interface LibraryRoutine {
  id: string;
  title: string;
  summary: string;
  group: string;
  mode: RoutineMode;
  maintained: boolean;
}

export type IntegrationStatus = "connected" | "available" | "needs-app-registration" | "unavailable";

/** One field a paste-a-key app asks for. Secret fields are typed as passwords and never shown back. */
export interface ApiKeyField {
  name: string;
  label: string;
  secret: boolean;
}

/** The paste-a-key block: what to paste, where to find it, and the fields to send. */
export interface ApiKeyBlock {
  label: string;
  docsUrl: string;
  fields: ApiKeyField[];
}

export interface Integration {
  id: string;
  name: string;
  status: IntegrationStatus;
  /** Why it can't be connected yet. Set only for unavailable apps. */
  reason: string | null;
  docsUrl: string;
  /** The app's plain one-line description, from its provider definition. */
  description: string;
  /** Set for paste-a-key apps. Absent or null for sign-in apps. */
  apiKey?: ApiKeyBlock | null;
  popular: boolean;
  app: string;
}

export interface McpServer {
  id: string;
  name: string;
  url: string;
  createdAt: string | number;
}

/** The Powers sub-nav: My powers, Routines, Skills, Integrations, Shared with me, Explore. Bundles sit under Routines. */
export type PowersTab = "mine" | "routines" | "skills" | "bundles" | "integrations" | "shared" | "explore";
