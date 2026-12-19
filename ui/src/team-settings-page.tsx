import { useState } from "react";
import { type MyTeam, useTeamActions, useTeamView } from "./data/teams";
import { askText } from "./dialogs";
import { LoadBoundary } from "./load-boundary";
import { errorText, Group, Row } from "./settings-parts";
import { AccessRulesGroup } from "./team-access";
import { AutoConnectRows } from "./team-auto-connect";
import { TeamGeneral } from "./team-general";
import { JoinSettingsGroup } from "./team-joining";
import { Button } from "./ui";

// The Team settings page: the team's details, who can join and who can do what, and the danger zone.

export function TeamSettingsPage(props: { team: MyTeam }) {
  return (
    <LoadBoundary>
      <Body team={props.team} />
    </LoadBoundary>
  );
}

function Body(props: { team: MyTeam }) {
  const { teamId, name } = props.team;
  const actions = useTeamActions();
  const { details } = useTeamView(teamId);
  const [problem, setProblem] = useState<string | null>(null);
  const role = details?.role ?? props.team.role;
  const can = (ability: string) => details?.abilities.includes(ability) ?? false;

  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  async function deleteTeam() {
    // Nothing is deleted until the owner types the team's name exactly.
    const typed = await askText({
      title: "Delete the team?",
      label: `Type "${name}" to delete it. This can't be undone.`,
      confirmLabel: "Delete team",
    });
    if (typed === null) return;
    if (typed !== name) return setProblem("That isn't the team's name, so nothing was deleted.");
    setProblem(null);
    try {
      await actions.deleteTeam(teamId, typed);
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  return (
    <>
      <h1 className="team-page-title">Team settings</h1>
      <p className="team-lede-inline">Manage team details and permissions.</p>
      <TeamGeneral team={props.team} details={details} />
      {can("access.read") && (
        <JoinSettingsGroup card teamId={teamId} canManage={can("access.manage")} canDomains={can("domain.associate")} />
      )}
      {can("access.read") && (
        <AccessRulesGroup
          teamId={teamId}
          myRole={role}
          canManage={can("access.manage")}
          extra={
            can("access.manage") && details ? (
              <AutoConnectRows teamId={teamId} on={details.autoConnect !== false} />
            ) : null
          }
        />
      )}
      {role === "owner" && (
        <Group
          title="Danger zone"
          foot="Its people and invitations go for everyone. Each person's own threads, story and library stay theirs."
        >
          <Row label="Delete team">
            <span className="team-danger">
              <Button kind="text" onClick={() => void deleteTeam()}>
                Delete
              </Button>
            </span>
          </Row>
        </Group>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
