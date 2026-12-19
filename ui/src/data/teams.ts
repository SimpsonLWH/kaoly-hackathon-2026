import { useMutation, usePaginatedQuery, useQueries, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import { createContext, useCallback, useContext, useMemo } from "react";
import type { Id } from "../backend/data-model";
import { useAccessToken } from "../auth-actions";
import { siteUrl } from "../picture";
import { api, CONVEX_URL, convexClient } from "./backend";

// Teams, live (convex/teams.ts, behind the backend flag teams.core). Every read and write is answered by the backend for the
// signed-in person; a refusal reaches the screens as plain words.

/** Whether teams are on for this person, set above the pages (teams-context.tsx). Null where nothing is set (a lone screen or a test): ask as usual. */
export const TeamsOnContext = createContext<boolean | null>(null);

/** A teams read that is not sent until teams are known to be on, so a person without them never makes a call the backend refuses. */
function useTeamsQuery(ref: Parameters<typeof useQuery>[0], args: Record<string, unknown> | "skip") {
  const on = useContext(TeamsOnContext) !== false;
  return useQuery(ref, on ? (args as never) : "skip");
}

export type TeamRole = "owner" | "admin" | "member";

export interface MyTeam {
  teamId: Id<"teams">;
  name: string;
  role: TeamRole;
  color?: string | null;
  logoUrl?: string | null;
}

export interface MyInvite {
  inviteId: Id<"teamInvites">;
  teamName: string;
  invitedByName: string | null;
  role: TeamRole;
  expiresAt: number;
}

export interface TeamDetails {
  teamId: Id<"teams">;
  name: string;
  role: TeamRole;
  abilities: string[];
  /** Whether a teammate who joins is linked to everyone else's AI employee (on unless switched off). */
  autoConnect?: boolean;
  memberCount: number;
  maxMembers: number;
  description?: string;
  color?: string | null;
  logoUrl?: string | null;
}

export interface TeamMember {
  userId: Id<"users">;
  name: string | null;
  email: string | null;
  role: TeamRole;
  joinedAt: number | null;
  /** The member's AI employee as their own app shows it: its picture (character id) and the name they gave it. */
  pemble?: { character: string; name: string | null };
}

export interface PendingInvite {
  inviteId: Id<"teamInvites">;
  email: string;
  role: TeamRole;
  expiresAt: number;
}

/** The teams you are on. Undefined while loading. */
export function useMyTeams(): MyTeam[] | undefined {
  return useTeamsQuery(api.teams.listMine, {}) as MyTeam[] | undefined;
}

/** Invitations waiting for you. Undefined while loading. */
export function useMyInvites(): MyInvite[] | undefined {
  return useTeamsQuery(api.teams.listMyInvites, {}) as MyInvite[] | undefined;
}

/** One team's details, its people, and (for those who may invite) its waiting invitations. */
export function useTeamView(teamId: Id<"teams">) {
  const details = useTeamsQuery(api.teams.details, { teamId }) as TeamDetails | undefined;
  const members = useTeamsQuery(api.teams.members, { teamId }) as TeamMember[] | undefined;
  const canInvite = details?.abilities.includes("member.invite") ?? false;
  const invites = useTeamsQuery(api.teams.pendingInvites, canInvite ? { teamId } : "skip") as
    | PendingInvite[]
    | undefined;
  return { details, members, invites, canInvite };
}

/** Every change a person can make to teams. Each one resolves, or throws the backend's own words. */
export function useTeamActions() {
  const create = useMutation(api.teams.create);
  const invite = useMutation(api.teams.invite);
  const accept = useMutation(api.teams.accept);
  const decline = useMutation(api.teams.decline);
  const revoke = useMutation(api.teams.revoke);
  const remove = useMutation(api.teams.remove);
  const leave = useMutation(api.teams.leave);
  // A role change shows in the members list at once; Convex puts it back if the backend refuses.
  const setRoleBase = useMutation(api.teams.setRole);
  const setRole = useMemo(
    () =>
      setRoleBase.withOptimisticUpdate((store, { teamId, userId, role }) => {
        const now = store.getQuery(api.teams.members, { teamId });
        if (now) {
          store.setQuery(
            api.teams.members,
            { teamId },
            (now as TeamMember[]).map((m) => (m.userId === userId ? { ...m, role } : m)) as never,
          );
        }
      }),
    [setRoleBase],
  );
  const transfer = useMutation(api.teams.transferOwnership);
  const deleteTeam = useMutation(api.teams.deleteTeam);
  return useMemo(
    () => ({
      create: (name: string) => create({ name }) as Promise<{ teamId: Id<"teams"> }>,
      invite: (teamId: Id<"teams">, email: string, role: "admin" | "member" = "member") =>
        invite({ teamId, email, role }) as Promise<{ inviteId: Id<"teamInvites">; notified: boolean }>,
      accept: (inviteId: Id<"teamInvites">) => accept({ inviteId }) as Promise<{ teamId: Id<"teams"> }>,
      decline: (inviteId: Id<"teamInvites">) => decline({ inviteId }),
      revoke: (inviteId: Id<"teamInvites">) => revoke({ inviteId }),
      remove: (teamId: Id<"teams">, userId: Id<"users">) => remove({ teamId, userId }),
      leave: (teamId: Id<"teams">) => leave({ teamId }),
      setRole: (teamId: Id<"teams">, userId: Id<"users">, role: "admin" | "member") =>
        setRole({ teamId, userId, role }),
      transfer: (teamId: Id<"teams">, toUserId: Id<"users">) => transfer({ teamId, toUserId }),
      deleteTeam: (teamId: Id<"teams">, confirmName: string) => deleteTeam({ teamId, confirmName }),
    }),
    [create, invite, accept, decline, revoke, remove, leave, setRole, transfer, deleteTeam],
  );
}

/** Whether `me` may remove `target`: owners and admins may, never themselves, never an owner, and only an owner an admin. */
export function mayRemove(me: TeamRole, meId: Id<"users">, target: { userId: Id<"users">; role: TeamRole }): boolean {
  if (target.userId === meId || target.role === "owner") return false;
  if (me === "owner") return true;
  return me === "admin" && target.role === "member";
}

export const ROLE_LABEL: Record<TeamRole, string> = { owner: "Owner", admin: "Admin", member: "Member" };

/** Your own user id, to tell which row is you. Undefined while loading. */
export function useMyUserId(): Id<"users"> | undefined {
  return (useQuery(api.users.me, {}) as { _id: Id<"users"> } | undefined)?._id;
}

// ---- Joining: who may join, requests, work-email domains (convex/teamsJoin.ts) ----

export type JoinPolicy = "invite" | "request" | "open";

export interface JoinSettings {
  policy: JoinPolicy;
  domains: string[];
}

export interface JoinRequest {
  requestId: Id<"teamJoinRequests">;
  teamId: Id<"teams">;
  userId: Id<"users">;
  name: string | null;
  email: string | null;
  createdAt: number;
}

export interface ReviewRequest extends JoinRequest {
  teamName: string;
}

export interface Joinable {
  teamId: Id<"teams">;
  name: string;
  createdByName: string | null;
  memberCount: number;
  policy: "request" | "open";
  requested: boolean;
}

export interface ActivityItem {
  id: string;
  kind: string;
  role: TeamRole | null;
  at: number;
  actorName: string | null;
  targetName: string | null;
  /** The audit view carries it; the team's feed only on an AI employee change (the AI employee's name). */
  detail?: string | null;
  /** On an AI employee change: the AI employee's picture (character id). */
  character?: string | null;
  /** On a Brévane feed line: who acted (employee id or "visitor"), who it went to, and the case it belongs to. */
  actorId?: string;
  feedKind?: string;
  toIds?: string[];
  caseId?: string | null;
}

/** The join policy and work-email domains. Skipped for anyone who may not see them. */
export function useJoinSettings(teamId: Id<"teams">, on: boolean): JoinSettings | undefined {
  return useTeamsQuery(api.teamsJoin.joinSettings, on ? { teamId } : "skip") as JoinSettings | undefined;
}

/** People asking to join, for those who may decide. */
export function useJoinRequests(teamId: Id<"teams">, on: boolean): JoinRequest[] | undefined {
  return useTeamsQuery(api.teamsJoin.listRequests, on ? { teamId } : "skip") as JoinRequest[] | undefined;
}

/** Requests waiting for you to decide, across your teams. */
export function useRequestsToReview(): ReviewRequest[] | undefined {
  return useTeamsQuery(api.teamsJoin.listRequestsAwaitingMyReview, {}) as ReviewRequest[] | undefined;
}

/** Teams a person with a work email can join, and what they already asked for. */
export function useJoinable(): Joinable[] | undefined {
  return useTeamsQuery(api.teamsJoin.joinable, {}) as Joinable[] | undefined;
}

/** The latest things that happened on a team, newest first. */
export function useTeamActivity(teamId: Id<"teams">, count = 8): ActivityItem[] | undefined {
  const r = usePaginatedQuery(api.teamsJoin.activity, useContext(TeamsOnContext) === false ? "skip" : { teamId }, {
    initialNumItems: count,
  });
  return r.status === "LoadingFirstPage" ? undefined : (r.results as ActivityItem[]);
}

/** The whole feed, a page at a time. */
export function useTeamFeed(teamId: Id<"teams">) {
  const r = usePaginatedQuery(api.teamsJoin.activity, useContext(TeamsOnContext) === false ? "skip" : { teamId }, {
    initialNumItems: 20,
  });
  return {
    items: r.status === "LoadingFirstPage" ? undefined : (r.results as ActivityItem[]),
    more: r.status === "CanLoadMore",
    loading: r.status === "LoadingMore",
    loadMore: () => r.loadMore(20),
  };
}

export function useJoinActions() {
  const setPolicy = useMutation(api.teamsJoin.setJoinPolicy);
  const addDomain = useMutation(api.teamsJoin.addJoinDomain);
  const removeDomain = useMutation(api.teamsJoin.removeJoinDomain);
  const join = useMutation(api.teamsJoin.join);
  const cancel = useMutation(api.teamsJoin.cancelRequest);
  const approve = useMutation(api.teamsJoin.approveRequest);
  const ignore = useMutation(api.teamsJoin.ignoreRequest);
  return useMemo(
    () => ({
      setPolicy: (teamId: Id<"teams">, policy: JoinPolicy) => setPolicy({ teamId, policy }),
      addDomain: (teamId: Id<"teams">, domain: string) => addDomain({ teamId, domain }),
      removeDomain: (teamId: Id<"teams">, domain: string) => removeDomain({ teamId, domain }),
      join: (teamId: Id<"teams">) => join({ teamId }) as Promise<{ status: "joined" | "requested" }>,
      cancel: (requestId: Id<"teamJoinRequests">) => cancel({ requestId }),
      approve: (requestId: Id<"teamJoinRequests">) => approve({ requestId }),
      ignore: (requestId: Id<"teamJoinRequests">) => ignore({ requestId }),
    }),
    [setPolicy, addDomain, removeDomain, join, cancel, approve, ignore],
  );
}

// ---- What the team knows (convex/teamMemory.ts) ----

export interface TeamNote {
  id: Id<"claims">;
  text: string;
  at: number;
  by: { userId: Id<"users">; name: string | null } | null;
  shared: boolean;
  canRemove: boolean;
}

export function useTeamNotes(teamId: Id<"teams">): TeamNote[] | undefined {
  return useTeamsQuery(api.teamMemory.facts, { teamId }) as TeamNote[] | undefined;
}

export function useTeamNoteActions() {
  const add = useMutation(api.teamMemory.addFact);
  const withdraw = useMutation(api.teamMemory.withdraw);
  return useMemo(
    () => ({
      add: (teamId: Id<"teams">, text: string) => add({ teamId, text }),
      withdraw: (claimId: Id<"claims">) => withdraw({ claimId }),
    }),
    [add, withdraw],
  );
}

export const POLICY_LABEL: Record<JoinPolicy, string> = {
  invite: "Invite only",
  request: "Ask to join",
  open: "Anyone at the work email",
};

// ---- Shared accounts and who may do what (convex/teamsConnections.ts, convex/teamsAccess.ts) ----

export type AccountMode = "all" | "restricted" | "routinesOnly";

export interface TeamAccount {
  connectionId: Id<"connections">;
  provider: string;
  accountEmail: string;
  status: "active" | "needs_reconnect" | "revoking" | "revoked";
  products: string[];
  mode: AccountMode;
  userIds: Id<"users">[];
  canUse: boolean;
  canManage: boolean;
}

/** The team's shared accounts you may see. Undefined while loading. */
export function useTeamAccounts(teamId: Id<"teams">): TeamAccount[] | undefined {
  return useTeamsQuery(api.teamsConnections.listForTeam, { teamId }) as TeamAccount[] | undefined;
}

export function useTeamAccountActions() {
  const setAccess = useMutation(api.teamsConnections.setAccess);
  const disconnect = useMutation(api.connections.disconnect);
  return useMemo(
    () => ({
      setAccess: (connectionId: Id<"connections">, mode: AccountMode, userIds?: Id<"users">[]) =>
        setAccess({ connectionId, mode, userIds }),
      disconnect: (connectionId: Id<"connections">) => disconnect({ connectionId }),
      /** The consent page for a new shared account; the page goes there. */
      async connect(teamId: Id<"teams">): Promise<string> {
        const { url } = await convexClient().action(api.connections.startConnect, {
          teamId,
          returnTo: window.location.origin,
        });
        return url;
      },
    }),
    [setAccess, disconnect],
  );
}

export interface AccessRule {
  ability: string;
  defaultRole: TeamRole;
  currentRole: TeamRole;
}

/** Who may do what in a team (any member can read it). Undefined while loading. */
export function useAccessRules(teamId: Id<"teams">, enabled: boolean): AccessRule[] | undefined {
  return useTeamsQuery(api.teamsAccess.rules, enabled ? { teamId } : "skip") as AccessRule[] | undefined;
}

export function useSetRule() {
  const base = useMutation(api.teamsAccess.setRule);
  const set = useMemo(
    () =>
      base.withOptimisticUpdate((store, args) => {
        const { teamId, ability, minRole } = args as unknown as {
          teamId: Id<"teams">;
          ability: string;
          minRole: TeamRole;
        };
        const now = store.getQuery(api.teamsAccess.rules, { teamId });
        if (now) {
          store.setQuery(
            api.teamsAccess.rules,
            { teamId },
            (now as AccessRule[]).map((r) => (r.ability === ability ? { ...r, currentRole: minRole } : r)) as never,
          );
        }
      }),
    [base],
  );
  return useMemo(
    () => (teamId: Id<"teams">, ability: string, minRole: TeamRole) => set({ teamId, ability, minRole } as never),
    [set],
  );
}

export interface ContactSharing {
  on: boolean;
  /** The line under the switch, in the backend's words (sharing works both ways). */
  note: string;
}

/** Whether teammates can find the people you know, for one team. Nothing while loading, and nothing when the backend has it off. */
export function useContactSharing(teamId: Id<"teams">): ContactSharing | undefined {
  const on = useContext(TeamsOnContext) !== false;
  const asked = useMemo(
    (): Parameters<typeof useQueries>[0] => (on ? { sharing: { query: api.teamContacts.mySharing, args: {} } } : {}),
    [on],
  );
  const r = (useQueries(asked) as Record<string, unknown>).sharing as
    | { teams: { teamId: Id<"teams">; sharing: boolean }[]; note: string }
    | Error
    | undefined;
  if (!r || r instanceof Error) return undefined;
  const mine = r.teams.find((t) => t.teamId === teamId);
  return mine ? { on: mine.sharing, note: r.note } : undefined;
}

export function useSetContactSharing() {
  const base = useMutation(api.teamContacts.setSharing);
  const set = useMemo(
    () =>
      base.withOptimisticUpdate((store, { teamId, on }) => {
        const now = store.getQuery(api.teamContacts.mySharing, {});
        if (now) {
          const r = now as { teams: { teamId: Id<"teams">; sharing: boolean }[]; note: string };
          store.setQuery(api.teamContacts.mySharing, {}, {
            ...r,
            teams: r.teams.map((t) => (t.teamId === teamId ? { ...t, sharing: on } : t)),
          } as never);
        }
      }),
    [base],
  );
  return useCallback((teamId: Id<"teams">, on: boolean) => set({ teamId, on }), [set]);
}

export type SharingLevel = "open" | "normal" | "ask_first";

export interface SharingSettings {
  /** What the team set, for everyone. */
  teamLevel: SharingLevel;
  /** What this person set for themselves, or null to follow the team. */
  myLevel: SharingLevel | null;
}

/** How much this person's AI employee tells teammates' AI employees without asking, for one team (convex/sharing.ts). Nothing while loading or when off. */
export function useSharingSettings(teamId: Id<"teams">): SharingSettings | undefined {
  const r = useTeamsQuery(api.sharing.settings, { teamId }) as SharingSettings | undefined;
  return r ? { teamLevel: r.teamLevel, myLevel: r.myLevel } : undefined;
}

export function useSharingActions() {
  const teamBase = useMutation(api.sharing.setTeamLevel);
  const mineBase = useMutation(api.sharing.setMyLevel);
  // The level moves on the page at once; Convex puts it back if the backend refuses.
  const team = useMemo(
    () =>
      teamBase.withOptimisticUpdate((store, { teamId, level }) => {
        const now = store.getQuery(api.sharing.settings, { teamId });
        if (now) store.setQuery(api.sharing.settings, { teamId }, { ...now, teamLevel: level } as never);
      }),
    [teamBase],
  );
  const mine = useMemo(
    () =>
      mineBase.withOptimisticUpdate((store, { teamId, level }) => {
        const now = store.getQuery(api.sharing.settings, { teamId });
        if (now) store.setQuery(api.sharing.settings, { teamId }, { ...now, myLevel: level } as never);
      }),
    [mineBase],
  );
  return useMemo(
    () => ({
      setTeam: (teamId: Id<"teams">, level: SharingLevel) => team({ teamId, level }),
      setMine: (teamId: Id<"teams">, level: SharingLevel | null) => mine({ teamId, level }),
    }),
    [team, mine],
  );
}

export interface SharingSuggestion {
  id: Id<"sharingRecommendations">;
  kind: "share_note" | "ask_contact";
  text: string;
}

/** The suggestions about what to share or whom to ask, newest first-in first-shown, at most three (convex/sharingRecommendations.ts). */
export function useSharingSuggestions() {
  const list = useTeamsQuery(api.sharingRecommendations.get, {}) as SharingSuggestion[] | undefined;
  const seen = useMutation(api.sharingRecommendations.markSeen);
  return { list, dismiss: (id: Id<"sharingRecommendations">) => seen({ ids: [id] }) };
}

export interface AuditItem extends ActivityItem {
  detail: string | null;
}

/** What narrows the audit log: one kind of line, and a time window (`from` inclusive, `to` exclusive, in ms). */
export interface AuditFilter {
  kind?: string;
  from?: number;
  to?: number;
}

/** The team's audit log, a page at a time, for people who may read it. */
export function useTeamAudit(teamId: Id<"teams">, on: boolean, filter: AuditFilter = {}) {
  const args = {
    teamId,
    ...(filter.kind ? { kind: filter.kind } : {}),
    ...(filter.from !== undefined ? { from: filter.from } : {}),
    ...(filter.to !== undefined ? { to: filter.to } : {}),
  };
  const r = usePaginatedQuery(
    api.teamsAudit.audit,
    useContext(TeamsOnContext) === false || !on ? "skip" : (args as never),
    { initialNumItems: 20 },
  );
  return {
    items: r.status === "LoadingFirstPage" ? undefined : (r.results as AuditItem[]),
    more: r.status === "CanLoadMore",
    loadMore: () => r.loadMore(20),
  };
}

export type SetupStep = "profile" | "invite" | "join_policy" | "account" | "access";

export interface TeamSetup {
  steps: { step: SetupStep; done: boolean }[];
  allDone: boolean;
  dismissed: boolean;
}

/** The first-run checklist, for people who may manage access (convex/teamsAdmin.ts). */
export function useTeamSetup(teamId: Id<"teams">, on: boolean): TeamSetup | null | undefined {
  return useTeamsQuery(api.teamsAdmin.setup, on ? { teamId } : "skip") as TeamSetup | null | undefined;
}

/** Ticking a step off by hand, and putting the checklist away or bringing it back. */
export function useTeamSetupActions() {
  const mark = useMutation(api.teamsAdmin.markStep);
  const dismiss = useMutation(api.teamsAdmin.dismissSetup);
  return useMemo(
    () => ({
      mark: (teamId: Id<"teams">, step: SetupStep, done: boolean) => mark({ teamId, step, done }),
      dismiss: (teamId: Id<"teams">, dismissed: boolean) => dismiss({ teamId, dismissed }),
    }),
    [mark, dismiss],
  );
}

export interface TeamHealth {
  members: number;
  versions: { version: string; count: number }[];
  newestVersion: string;
  unknownVersion: number;
  behind: { name: string | null; version: string }[];
  failedJobs: number;
  failedJobsCapped: boolean;
  connectionsNeedingReconnect: number;
}

/** Counts of app versions and failures for people who may manage access (convex/teamsAdmin.ts health). */
export function useTeamHealth(teamId: Id<"teams">, on: boolean): TeamHealth | undefined {
  return useTeamsQuery(api.teamsAdmin.health, on ? { teamId } : "skip") as TeamHealth | undefined;
}

export interface TeamBilling {
  plan: string;
  planName: string;
  seats: number;
  pickPlan: string;
  plans: { id: string; name: string }[];
}

/** The team's plan and seats, for people who may manage billing. */
export function useTeamBilling(teamId: Id<"teams">, on: boolean): TeamBilling | undefined {
  return useTeamsQuery(api.teamBilling.overview, on ? { teamId } : "skip") as TeamBilling | undefined;
}

export interface TeamDetailsChange {
  name?: string;
  description?: string;
  color?: string;
  /** A file this person posted with `uploadLogo`. */
  logo?: string | null;
}

/** Changing the team's details and logo (convex/teamSettings.ts). Each throws the backend's own words. */
export function useTeamSettingsActions() {
  const update = useMutation(api.teamSettings.update);
  const token = useAccessToken();
  return useMemo(
    () => ({
      async update(teamId: Id<"teams">, change: TeamDetailsChange): Promise<void> {
        const r = (await update({ teamId, ...change } as never)) as
          | { ok: boolean; message?: string }
          | null
          | undefined;
        if (r && r.ok === false) throw new Error(r.message ?? "That didn't save.");
      },
      /** Posts the picture to the server; the reply names the stored file. Throws plain words when refused. */
      async uploadLogo(teamId: Id<"teams">, file: File): Promise<string> {
        if (token === null) throw new Error("Sign in to change the logo.");
        if (!CONVEX_URL) throw new Error("The logo can't be changed in this build.");
        let res: Response;
        try {
          res = await fetch(`${siteUrl(CONVEX_URL)}/team/logo?teamId=${teamId}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": file.type },
            body: file,
          });
        } catch {
          throw new Error("The logo didn't upload. Try again.");
        }
        if (res.status === 403) throw new Error("You can't change this team's logo.");
        if (res.status === 413) throw new Error("That picture is too big. Use one under 512 KB.");
        if (res.status === 415) throw new Error("Use a PNG, JPEG or WebP picture.");
        if (res.status === 429) throw new Error("Too many uploads for now. Try again later.");
        if (!res.ok) throw new Error("The logo didn't upload. Try again.");
        const id = ((await res.json().catch(() => ({}))) as { storageId?: string }).storageId;
        if (!id) throw new Error("The logo didn't upload. Try again.");
        return id;
      },
    }),
    [update, token],
  );
}

// ---- Linking teammates' AI employees (convex/teamsLinks.ts, not on main yet: called by name) ----

const setAutoConnectRef = makeFunctionReference<"mutation", { teamId: Id<"teams">; on: boolean }, null>(
  "teamsLinks:setAutoConnect",
);
const connectAllRef = makeFunctionReference<"mutation", { teamId: Id<"teams"> }, null>("teamsLinks:connectAll");

export function useTeamLinkActions() {
  const setAuto = useMutation(setAutoConnectRef);
  const all = useMutation(connectAllRef);
  return useMemo(
    () => ({
      setAutoConnect: (teamId: Id<"teams">, on: boolean) => setAuto({ teamId, on }),
      connectAll: (teamId: Id<"teams">) => all({ teamId }),
    }),
    [setAuto, all],
  );
}
