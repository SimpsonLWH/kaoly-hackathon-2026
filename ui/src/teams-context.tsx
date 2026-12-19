import { useQuery } from "./backend/react";
import { Component, createContext, type ReactNode, useContext } from "react";
import { api } from "./data/backend";
import { useOrgSync } from "./data/orgs";
import {
  type MyInvite,
  type MyTeam,
  type ReviewRequest,
  TeamsOnContext,
  useMyInvites,
  useMyTeams,
  useRequestsToReview,
} from "./data/teams";
import { enabled } from "./features";
import { isInviteOnly } from "./invite-only-model";

// Your teams and the invitations waiting for you, read once above the pages (convex/teams.ts). The rail shows the Team tab only
// once you are on a team, Home shows invitations, and the account menu names your team. While teams are not switched on for
// the person (the backend refuses), nothing here shows and the rest of the app goes on without it.

export interface TeamsNow {
  teams: MyTeam[];
  invites: MyInvite[];
  /** People asking to join a team you can decide for. */
  reviews: ReviewRequest[];
  /** Settings > General > Show Team tab turned off (userPreferences.teamTabHidden): Team leaves the rail while you are on no team. */
  teamTabHidden?: boolean;
}

export const TeamsContext = createContext<TeamsNow | null>(null);

class Quietly extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(error: unknown) {
    if (isInviteOnly(error)) throw error;
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Source({ children }: { children: ReactNode }) {
  useOrgSync();
  const teams = useMyTeams();
  const invites = useMyInvites();
  const reviews = useRequestsToReview();
  const on = useContext(TeamsOnContext);
  const hidden = useQuery(api.userPreferences.getTeamTabHidden, on ? {} : "skip") === true;
  const value =
    teams === undefined || invites === undefined
      ? null
      : { teams, invites, reviews: reviews ?? [], ...(hidden && { teamTabHidden: true }) };
  return <TeamsContext.Provider value={value}>{children}</TeamsContext.Provider>;
}

// Nothing about teams is read until the backend says they are on for this person. Until then every teams hook is skipped, so
// a person without them makes no call the backend would refuse.
function Gate({ children }: { children: ReactNode }) {
  const on = useQuery(api.teams.enabled, {}) === true;
  return (
    <TeamsOnContext.Provider value={on}>
      <Source>{children}</Source>
    </TeamsOnContext.Provider>
  );
}

export function TeamsProvider({ children }: { children: ReactNode }) {
  if (!enabled("team")) return <>{children}</>;
  return (
    <Quietly fallback={children}>
      <Gate>{children}</Gate>
    </Quietly>
  );
}

/** Your teams and waiting invitations; null while loading, when teams are off for you, or on a screen with no connection. */
export function useTeams(): TeamsNow | null {
  return useContext(TeamsContext);
}
