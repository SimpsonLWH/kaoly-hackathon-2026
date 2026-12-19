import { call, noOldDecisions } from "./api";
import type {
  Approval,
  Bundle,
  DraftRoutine,
  Integration,
  LibraryRoutine,
  McpServer,
  Routine,
  RoutineDetail,
  RoutineInput,
  Run,
  SaveResult,
  Share,
  Skill,
} from "./powers-types";

// Every Powers call, by the contract's routes (POWERS-CONTRACT.md). Calls go through the same
// signed-in client as the rest of the site.

const base = "/v1/assistant/powers";
const at = (id: string) => encodeURIComponent(id);

export const powers = {
  routines: () => call<{ routines: Routine[] }>("GET", `${base}/routines`),
  saveRoutine: (input: RoutineInput) => call<SaveResult>("POST", `${base}/routines`, input),
  updateRoutine: (id: string, input: RoutineInput) => call<SaveResult>("PUT", `${base}/routines/${at(id)}`, input),
  draft: (text: string) => call<{ draft: DraftRoutine }>("POST", `${base}/routines/draft`, { text }),
  routine: (id: string) => call<RoutineDetail>("GET", `${base}/routines/${at(id)}`),
  deleteRoutine: (id: string) => call<{ deleted: boolean }>("DELETE", `${base}/routines/${at(id)}`),
  setEnabled: (id: string, enabled: boolean) =>
    call<{ routine: Routine }>("POST", `${base}/routines/${at(id)}/enabled`, { enabled }),
  setLook: (id: string, look: { icon: string; color: string }) =>
    call<{ routine: Routine }>("POST", `${base}/routines/${at(id)}/look`, look),
  runRoutine: (id: string, dryRun: boolean) =>
    call<{ run: Run }>("POST", `${base}/routines/${at(id)}/run`, dryRun ? { dryRun: true } : {}),
  runs: (id: string) => call<{ runs: Run[] }>("GET", `${base}/routines/${at(id)}/runs`),
  version: (id: string, n: number) => call<{ routine: Routine }>("GET", `${base}/routines/${at(id)}/versions/${n}`),
  shareRoutine: (id: string) => call<{ share: Share }>("POST", `${base}/routines/${at(id)}/share`, { to: "explore" }),
  run: (runId: string) => call<{ run: Run }>("GET", `${base}/runs/${at(runId)}`),

  // Approvals are decided only on their own cards (api.ts, noOldDecisions); deciding them all at once is gone.
  approvals: () => noOldDecisions<{ approvals: Approval[] }>(),
  decide: (_id: string, _decision: "allow" | "reject") => noOldDecisions<{ approval: Approval }>(),
  decideAll: (_body: { action: "allow" | "reject" | "dismiss"; confirm: true }) =>
    noOldDecisions<{ changed: number; kept: number }>(),

  skills: () => call<{ skills: Skill[] }>("GET", `${base}/skills`),
  createSkill: (input: { name: string; description: string; body: string }) =>
    call<{ skill: Skill }>("POST", `${base}/skills`, input),
  uploadSkill: (file: File) => call<{ skill: Skill }>("POST", `${base}/skills/upload`, undefined, file),
  deleteSkill: (id: string) => call<{ deleted: boolean }>("DELETE", `${base}/skills/${at(id)}`),
  shareSkill: (id: string) => call<{ share: Share }>("POST", `${base}/skills/${at(id)}/share`, { to: "explore" }),

  integrations: () => call<{ integrations: Integration[] }>("GET", `${base}/integrations?filter=all`),
  connectIntegration: (id: string) => call<{ url: string }>("POST", `${base}/integrations/${at(id)}/connect`),
  // A paste-a-key app's fields. The route sits outside /powers (POWERS-CONTRACT.md, routes.ts).
  pasteKey: (app: string, fields: Record<string, string>) =>
    call<{ connected: string }>("POST", "/v1/assistant/connectors/paste", { app, fields }),
  disconnectIntegration: (id: string) =>
    call<{ disconnected: boolean }>("DELETE", `${base}/integrations/${at(id)}/connect`),
  requestIntegration: (text: string) => call<{ ok: true }>("POST", `${base}/integrations/requests`, { text }),
  mcpServers: () => call<{ servers: McpServer[] }>("GET", `${base}/mcp`),
  addMcpServer: (name: string, url: string) => call<{ server: McpServer }>("POST", `${base}/mcp`, { name, url }),
  removeMcpServer: (id: string) => call<{ deleted: boolean }>("DELETE", `${base}/mcp/${at(id)}`),

  library: () => call<{ routines: LibraryRoutine[] }>("GET", `${base}/library`),
  installLibrary: (id: string, options: { timeZone: string; time: string }) =>
    call<{ routine: Routine }>("POST", `${base}/library/${at(id)}/install`, options),
  shared: () => call<{ withMe: Share[]; explore: Share[] }>("GET", `${base}/shared`),
  // A bundle adds several things, so it needs confirm: true (the list it adds is shown first).
  installShared: (id: string, body?: { confirm: true }) =>
    call<{ routine?: Routine; skill?: Skill; bundle?: { name: string; routines: Routine[]; skills: Skill[] } }>(
      "POST",
      `${base}/shared/${at(id)}/install`,
      body,
    ),

  bundles: () => call<{ bundles: Bundle[] }>("GET", `${base}/bundles`),
  createBundle: (input: { name: string; description: string; routines: string[]; skills: string[] }) =>
    call<{ bundle: Bundle }>("POST", `${base}/bundles`, input),
  updateBundle: (id: string, input: { name: string; description: string; routines: string[]; skills: string[] }) =>
    call<{ bundle: Bundle }>("PUT", `${base}/bundles/${at(id)}`, input),
  deleteBundle: (id: string) => call<{ deleted: boolean }>("DELETE", `${base}/bundles/${at(id)}`),
  shareBundle: (id: string, to: "team" | "explore") =>
    call<{ shared: { to: string; count: number } }>("POST", `${base}/bundles/${at(id)}/share`, { to }),
};
