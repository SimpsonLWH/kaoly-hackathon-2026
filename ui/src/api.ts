import { ApiError } from "./request";
import type {
  AgentIdentity,
  AgentSettings,
  Attachment,
  ClaimConfidence,
  Dashboard,
  Decision,
  DiffLine,
  KnowledgeGraph,
  KnowledgeHit,
  Memory,
  Session,
  Settings,
  SettingsPatch,
  TeamClaim,
  TeamPage,
  ThreadLevel,
  TrustedContact,
  WikiPage,
  WikiPageSummary,
  WikiUpdate,
} from "./types";

// The old server's calls, kept so the screens that use them still build while they wait for their
// Convex backend. None of those screens is reachable (features.ts), and every call here refuses at once
// without touching the network, so nothing on screen can reach a backend that doesn't exist. Live data
// goes through data/ (Convex). When a screen moves to Convex, its calls here are deleted.

export { ApiError, BUSY, OFFLINE, plainError } from "./request";

/** What any call to a backend that isn't built yet says. */
export const NOT_YET = "This isn't available yet.";

function notYet(): ApiError {
  return new ApiError(0, NOT_YET);
}

type Uploader = (file: File) => Promise<Attachment>;

// Sending a file needs the signed-in token, which only a component under the sign-in provider can read, so the app
// installs the real uploader from there (data/attachments.tsx). Until then, and in mock mode, a file is refused.
let uploader: Uploader = async () => {
  throw notYet();
};
let discarder: (id: string) => Promise<void> = async () => undefined;

/** The app installs the real upload and discard (data/attachments.tsx); null puts the refusal back. */
export function setUploader(fn: { upload: Uploader; discard: (id: string) => Promise<void> } | null) {
  uploader =
    fn?.upload ??
    (async () => {
      throw notYet();
    });
  discarder = fn?.discard ?? (async () => undefined);
}

/** Lets go of an uploaded file the owner took off before sending, so it stops counting toward the unsent limit. */
function discard(id: string): Promise<void> {
  return discarder(id);
}

function upload(file: File): Promise<Attachment> {
  return uploader(file);
}

/** The message body; `attachments` is left out when there are none, so plain messages are unchanged. */
function withFiles(text: string, attachments: string[]) {
  return attachments.length ? { text, attachments } : { text };
}

type ServeCall = (method: string, path: string, body?: unknown, file?: File, timeoutMs?: number) => Promise<unknown>;

// The live server is not reachable from here yet, so every call refuses. Only the mock entry replaces this (serveMockCalls),
// and only in mock mode; nothing in the live app does.
let serve: ServeCall = async () => {
  throw notYet();
};

/** Mock mode only (mock/index.tsx): answers the server calls with fixtures instead of the refusal above. */
export function serveMockCalls(fn: ServeCall) {
  serve = fn;
}

export async function call<T>(
  method: string,
  path: string,
  body?: unknown,
  file?: File,
  timeoutMs?: number,
): Promise<T> {
  return (await serve(method, path, body, file, timeoutMs)) as T;
}

/** The old server's approvals and decisions. They have no route at all, not even one that refuses: an
 * approval is decided only on its own card, through Convex (needs-go.tsx, data/actions.ts), one at a time. */
export async function noOldDecisions<T>(): Promise<T> {
  throw notYet();
}

/** A binary response (screenshots, exports). */
export async function fetchBlob(_path: string): Promise<Blob> {
  throw notYet();
}
const blob = fetchBlob;

const part = (id: string, partId: string) =>
  `/v1/assistant/sessions/${encodeURIComponent(id)}/parts/${encodeURIComponent(partId)}`;

export const api = {
  dashboard: () => call<Dashboard>("GET", "/v1/assistant"),
  session: (id: string) => call<Session>("GET", `/v1/assistant/sessions/${encodeURIComponent(id)}`),
  upload,
  discard,
  start: (text: string, attachments: string[] = []) =>
    call<Session>("POST", "/v1/assistant/sessions", withFiles(text, attachments)),
  say: (id: string, text: string, attachments: string[] = []) =>
    call<Session>("POST", `/v1/assistant/sessions/${encodeURIComponent(id)}/messages`, withFiles(text, attachments)),
  privately: (id: string, text: string) =>
    call<unknown>("POST", `/v1/assistant/sessions/${encodeURIComponent(id)}/private`, { text }),
  answer: (id: string, text: string) =>
    call<Session>("POST", `/v1/assistant/sessions/${encodeURIComponent(id)}/answer`, { text }),
  rename: (id: string, title: string) =>
    call<Session>("POST", `/v1/assistant/sessions/${encodeURIComponent(id)}/title`, { title }),
  stop: (id: string) => call<Session>("POST", `/v1/assistant/sessions/${encodeURIComponent(id)}/stop`),
  askToSend: (id: string) => call<unknown>("POST", `/v1/assistant/sessions/${encodeURIComponent(id)}/send`),
  decide: (_jobId: string, _decision: Decision) => noOldDecisions<unknown>(),
  macRequest: (id: string) =>
    call<{ device: string; code: string; byEmail?: boolean }>(
      "GET",
      `/v1/assistant/mac-sign-in/${encodeURIComponent(id)}`,
    ),
  connectMac: (id: string) =>
    call<{ device: string }>("POST", `/v1/assistant/mac-sign-in/${encodeURIComponent(id)}/connect`),
  emailLink: (email: string) =>
    call<unknown>("POST", "/v1/assistant/sign-in", { email, origin: location.origin, app: "web" }),
  agent: () => call<{ identity: AgentIdentity }>("GET", "/v1/assistant/agent"),
  saveAgent: (patch: Partial<Omit<AgentIdentity, "initials" | "signOffPreview" | "updatedAt">>) =>
    call<{ identity: AgentIdentity }>("PATCH", "/v1/assistant/agent", patch),
  wikiPages: () => call<{ pages: WikiPageSummary[] }>("GET", "/v1/assistant/agent/wiki/pages"),
  wikiPage: (slug: string) => call<{ page: WikiPage }>("GET", `/v1/assistant/agent/wiki/pages/${slugPath(slug)}`),
  wikiUpdates: () => call<{ updates: WikiUpdate[] }>("GET", "/v1/assistant/agent/wiki/updates"),
  // The team's knowledge: search, the graph, one person or project as each teammate has it, and the
  // owner's corrections to their own claims.
  knowledgeSearch: (q: string) =>
    call<{ hits: KnowledgeHit[] }>("GET", `/v1/assistant/knowledge/search?q=${encodeURIComponent(q)}`),
  knowledgeGraph: () => call<KnowledgeGraph>("GET", "/v1/assistant/knowledge/graph"),
  knowledgePage: (slug: string) =>
    call<TeamPage>("GET", `/v1/assistant/knowledge/page?slug=${encodeURIComponent(slug)}`),
  correctClaim: (id: string, patch: { text?: string; confidence?: ClaimConfidence }) =>
    call<{ claim: TeamClaim }>("PATCH", `/v1/assistant/knowledge/claims/${encodeURIComponent(id)}`, patch),
  removeClaim: (id: string) => call<{ ok: true }>("DELETE", `/v1/assistant/knowledge/claims/${encodeURIComponent(id)}`),
  editSection: (slug: string, sectionId: string, markdown: string) =>
    call<{ page: WikiPage }>("PUT", `/v1/assistant/agent/wiki/pages/${slugPath(slug)}/sections/${sectionId}`, {
      markdown,
    }),
  proposeEdit: (slug: string, sectionId: string, instruction: string) =>
    call<{ markdown: string; diff: DiffLine[] }>(
      "POST",
      `/v1/assistant/agent/wiki/pages/${slugPath(slug)}/sections/${sectionId}/chat-edit`,
      { instruction },
    ),
  saveProposedEdit: (slug: string, sectionId: string, markdown: string, instruction: string) =>
    call<{ page: WikiPage }>(
      "POST",
      `/v1/assistant/agent/wiki/pages/${slugPath(slug)}/sections/${sectionId}/chat-edit/save`,
      { markdown, instruction },
    ),
  memories: () => call<{ memories: Memory[] }>("GET", "/v1/assistant/agent/memory"),
  addMemory: (text: string) => call<{ memory: Memory }>("POST", "/v1/assistant/agent/memory", { text }),
  editMemory: (id: string, text: string) =>
    call<{ memory: Memory }>("PATCH", `/v1/assistant/agent/memory/${encodeURIComponent(id)}`, { text }),
  deleteMemory: (id: string) => call<{ ok: true }>("DELETE", `/v1/assistant/agent/memory/${encodeURIComponent(id)}`),
  settings: () => call<Settings>("GET", "/v1/assistant/settings"),
  saveSettings: (patch: SettingsPatch) => call<Settings>("PATCH", "/v1/assistant/settings", patch),
  trusted: () => call<{ contacts: TrustedContact[] }>("GET", "/v1/assistant/settings/trusted"),
  addTrusted: (c: { email: string; name: string; relationship: string }) =>
    call<TrustedContact>("POST", "/v1/assistant/settings/trusted", c),
  removeTrusted: (id: string) => call<unknown>("DELETE", `/v1/assistant/settings/trusted/${encodeURIComponent(id)}`),
  threadLevel: (threadId: string) =>
    call<{ threadId: string; level: ThreadLevel | null }>(
      "GET",
      `/v1/assistant/settings/threads/${encodeURIComponent(threadId)}/notifications`,
    ),
  setThreadLevel: (threadId: string, level: ThreadLevel | null) =>
    call<{ threadId: string; level: ThreadLevel | null }>(
      "PATCH",
      `/v1/assistant/settings/threads/${encodeURIComponent(threadId)}/notifications`,
      { level },
    ),
  takeControl: (id: string, partId: string) => call<{ liveUrl: string }>("POST", `${part(id, partId)}/take-control`),
  handBack: (id: string, partId: string) => call<unknown>("POST", `${part(id, partId)}/hand-back`),
  cancelSignIn: (id: string, partId: string) => call<unknown>("POST", `${part(id, partId)}/sign-in/cancel`),
  screenshot: (id: string, partId: string, shotAt: number) => blob(`${part(id, partId)}/screen?t=${shotAt}`),
  saveJobSettings: (id: string, patch: Partial<AgentSettings>) =>
    call<AgentSettings>("PATCH", `/v1/assistant/sessions/${encodeURIComponent(id)}/settings`, patch),
  archive: (id: string, archived: boolean) =>
    call<unknown>("POST", `/v1/assistant/sessions/${encodeURIComponent(id)}/archive`, { archived }),
};

// "profile/background" stays a path with its slash; each part is encoded on its own.
const slugPath = (slug: string) => slug.split("/").map(encodeURIComponent).join("/");
