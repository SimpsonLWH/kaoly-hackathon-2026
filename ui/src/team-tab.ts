import { useTeams } from "./teams-context";

/** Whether the rail and the phone's More menu show Team: teams are on for you, and you are on a team or kept Settings > General >
 * Show Team tab on (userPreferences.teamTabHidden, read with your teams). While you are on a team the tab always shows. */
export function useTeamTab(): boolean {
  const teams = useTeams();
  if (!teams) return false;
  return teams.teams.length > 0 || teams.teamTabHidden !== true;
}
