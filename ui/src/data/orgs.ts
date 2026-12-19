import { useMutation, usePaginatedQuery, useQuery } from "../backend/react";
import { makeFunctionReference, type PaginationOptions, type PaginationResult } from "../backend/server";
import { useContext, useEffect, useMemo, useRef } from "react";
import type { Id } from "../backend/data-model";
import { convexClient } from "./backend";
import { type TeamMember, TeamsOnContext } from "./teams";

// Organisations, live (convex/orgs.ts, behind the same flag as teams). One per company: its people are the members of an
// "everyone" team, and the teams inside it are flat. Not on main yet, so the calls are made by name until the generated API has them.

export type MyOrg =
  | {
      state: "member";
      orgId: string;
      name: string;
      everyoneTeamId: Id<"teams">;
      role: "owner" | "admin" | "member";
      domains: string[];
      memberCount: number;
      maxMembers: number;
    }
  | { state: "joinable"; domain: string }
  | { state: "can_create"; domain: string }
  | { state: "none" };

const mineRef = makeFunctionReference<"query", Record<string, never>, MyOrg>("orgs:mine");
const createRef = makeFunctionReference<"mutation", { name: string }, { orgId: string; teamId: Id<"teams"> }>(
  "orgs:create",
);
const syncRef = makeFunctionReference<"mutation", Record<string, never>, { joined: boolean }>("orgs:syncMine");
const renameRef = makeFunctionReference<"mutation", { name: string }, null>("orgs:rename");
const addDomainRef = makeFunctionReference<"mutation", { domain: string }, null>("orgs:addDomain");
const removeDomainRef = makeFunctionReference<"mutation", { domain: string }, null>("orgs:removeDomain");
const setRoleRef = makeFunctionReference<"mutation", { userId: string; role: "admin" | "member" }, null>(
  "orgs:setRole",
);
const removeMemberRef = makeFunctionReference<"mutation", { userId: string }, null>("orgs:removeMember");
const claimsRef = makeFunctionReference<
  "query",
  Record<string, never>,
  { domain: string; addedByName: string | null; createdAt: number }[]
>("orgs:domainClaims");
const pageRef = makeFunctionReference<
  "query",
  { teamId: Id<"teams">; paginationOpts: PaginationOptions },
  PaginationResult<TeamMember>
>("teams:membersPage");

export type WorkspaceSetup = { clientId: string | null; scopes: string[]; steps: string[] };
const setupRef = makeFunctionReference<"query", Record<string, never>, WorkspaceSetup>("orgWorkspace:setup");
const statusRef = makeFunctionReference<"query", Record<string, never>, { blocked: number; members: number }>(
  "orgWorkspace:status",
);
const reportBlockedRef = makeFunctionReference<"mutation", Record<string, never>, { adminName: string | null }>(
  "orgWorkspace:reportBlocked",
);

/** What a company admin needs to allow Pemblo in Google's Admin console. Only admins may ask, so it is skipped for everyone else. */
export function useWorkspaceSetup(admin: boolean): WorkspaceSetup | undefined {
  const on = useContext(TeamsOnContext) === true;
  return useQuery(setupRef, on && admin ? {} : "skip");
}

/** How many of the company's people were blocked by the admin's Google settings and have not connected since. */
export function useWorkspaceStatus(admin: boolean): { blocked: number; members: number } | undefined {
  const on = useContext(TeamsOnContext) === true;
  return useQuery(statusRef, on && admin ? {} : "skip");
}

/** Tells the company that this person's Google connect was blocked; returns the admin's name, if any. Never throws: it is only a nudge. */
export async function reportGoogleBlocked(): Promise<string | null> {
  try {
    return (await convexClient().mutation(reportBlockedRef, {})).adminName;
  } catch {
    return null;
  }
}

/** Your organisation, or what you could do about it. Undefined while loading and while teams are off. */
export function useMyOrg(): MyOrg | undefined {
  const on = useContext(TeamsOnContext) === true;
  return useQuery(mineRef, on ? {} : "skip");
}

export function useOrgActions() {
  const create = useMutation(createRef);
  return useMemo(() => ({ create: (name: string) => create({ name }) }), [create]);
}

export type DomainClaim = { domain: string; addedByName: string | null; createdAt: number };

/** Who added which domain. Only org admins may ask, so it is skipped for everyone else. */
export function useDomainClaims(admin: boolean): DomainClaim[] | undefined {
  const on = useContext(TeamsOnContext) === true;
  return useQuery(claimsRef, on && admin ? {} : "skip");
}

/** What an org admin can change: the name, the domains, a person's role, and who is in. */
export function useOrgAdminActions() {
  const rename = useMutation(renameRef);
  const addDomain = useMutation(addDomainRef);
  const removeDomain = useMutation(removeDomainRef);
  const setRole = useMutation(setRoleRef);
  const removeMember = useMutation(removeMemberRef);
  return useMemo(
    () => ({
      rename: (name: string) => rename({ name }),
      addDomain: (domain: string) => addDomain({ domain }),
      removeDomain: (domain: string) => removeDomain({ domain }),
      setRole: (userId: string, role: "admin" | "member") => setRole({ userId, role }),
      removeMember: (userId: string) => removeMember({ userId }),
    }),
    [rename, addDomain, removeDomain, setRole, removeMember],
  );
}

/** Puts you into your company's organisation, once, the first time the app loads with teams on. Skipped while they are off, so nothing is refused. */
export function useOrgSync() {
  const on = useContext(TeamsOnContext) === true;
  const sync = useMutation(syncRef);
  const done = useRef(false);
  useEffect(() => {
    if (!on || done.current) return;
    done.current = true;
    // A failed join is not worth a message: the next load tries again.
    try {
      sync({}).catch(() => {});
    } catch {}
  }, [on, sync]);
}

export const MEMBER_PAGE = 50;

/** The people of a big team, 50 at a time. */
export function useMembersPage(teamId: Id<"teams">, on: boolean) {
  const { results, status, loadMore } = usePaginatedQuery(pageRef, on ? { teamId } : "skip", {
    initialNumItems: MEMBER_PAGE,
  });
  return {
    members: status === "LoadingFirstPage" ? undefined : (results as TeamMember[]),
    more: status === "CanLoadMore",
    loadingMore: status === "LoadingMore",
    loadMore: () => loadMore(MEMBER_PAGE),
  };
}

/** Whether a person matches what was typed: their name or address contains it, in any case. */
export function matchesSearch(m: Pick<TeamMember, "name" | "email">, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return `${m.name ?? ""} ${m.email ?? ""}`.toLowerCase().includes(q);
}
