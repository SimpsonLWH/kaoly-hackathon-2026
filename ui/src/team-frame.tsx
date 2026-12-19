import { useContext, useEffect, useRef, useState } from "react";
import { type MyTeam, TeamsOnContext, useMyTeams, useTeamActions, useTeamView } from "./data/teams";
import { askText, toast } from "./dialogs";
import { TeamFiles } from "./doc-sharing";
import { extrasHidden } from "./features";
import { type GlyphName, TIcon } from "./glyphs";
import { LoadBoundary } from "./load-boundary";
import { go, type TeamTab } from "./router";
import { Settings } from "./settings";
import { Section } from "./shell";
import { DEFAULT_COLOR } from "./team-general";
import { TeamLogs } from "./team-logs";
import { initialsOf, TeamMembers } from "./team-members";
import { ChartListSwitch, TeamChart } from "./team-chart";
import { OrgMembers, useEveryoneTeamId } from "./team-org";
import { TeamOverview } from "./team-overview";
import { TeamSettingsPage } from "./team-settings-page";
import { TeamThreads } from "./team-threads";
import "./team-page.css";

// The Team area: a column of pages beside the page (Team overview, Members, then Settings below a line), the same frame as Powers.
// Before you are on a team the page is the old start-a-team screen. Pages not built yet have no place in the column.

export function TeamArea(props: { tab?: TeamTab }) {
  return (
    <LoadBoundary>
      <TeamAreaBody tab={props.tab} />
    </LoadBoundary>
  );
}

function TeamAreaBody(props: { tab?: TeamTab }) {
  const teams = useMyTeams();
  const teamsOn = useContext(TeamsOnContext);
  const [picked, setPicked] = useState<string | null>(null);
  // With teams off nothing is asked, so "still loading" would never end.
  if (teamsOn === false) return <p className="empty">Teams aren't switched on for you yet.</p>;
  if (teams === undefined) return <p className="empty">Loading…</p>;
  const team = teams.find((t) => t.teamId === picked) ?? teams[0];
  if (!team) return <Settings section="team" teamHome />;
  return <TeamFrame teams={teams} team={team} pick={setPicked} tab={props.tab} />;
}

function TeamFrame(props: { teams: MyTeam[]; team: MyTeam; pick: (id: string) => void; tab?: TeamTab }) {
  const { team, teams } = props;
  const { details } = useTeamView(team.teamId);
  const logs = details?.abilities.includes("audit_log.read") ?? false;
  const everyone = useEveryoneTeamId();
  return (
    <Section
      title={team.name}
      subClass="sub-team"
      header={<TeamSwitcher teams={teams} team={team} pick={props.pick} everyone={everyone} />}
      nav={navFor(props.tab, logs)}
    >
      <div className="team-page">
        {props.tab === "logs" ? (
          <TeamLogs key={team.teamId} team={team} />
        ) : props.tab === "org" ? (
          <TeamChart key={team.teamId} />
        ) : props.tab === "members" ? (
          team.teamId === everyone ? (
            <OrgMembers key={team.teamId} team={team} headerAction={<ChartListSwitch value="members" />} />
          ) : (
            <TeamMembers key={team.teamId} team={team} headerAction={<ChartListSwitch value="members" />} />
          )
        ) : props.tab === "chats" ? (
          <TeamThreads key={team.teamId} team={team} />
        ) : props.tab === "files" ? (
          <>
            <h1 className="team-page-title">Files</h1>
            <TeamFiles />
          </>
        ) : props.tab === "settings" ? (
          <TeamSettingsPage key={team.teamId} team={team} />
        ) : (
          <TeamOverview key={team.teamId} team={team} />
        )}
      </div>
    </Section>
  );
}

function navFor(tab: TeamTab | undefined, logs: boolean) {
  const page = (label: string, to: TeamTab | undefined, divider = false, icon?: GlyphName) => ({
    label,
    icon,
    divider,
    on: tab === to || (to === "org" && tab === "members"),
    onClick: () => go(to ? { name: "team" as const, tab: to } : { name: "team" as const }),
  });
  return [
    page("Team overview", undefined),
    page("Org chart", "org"),
    // The reference's team pages have no Chats or Files; they stay with the extra screens.
    ...(extrasHidden() ? [] : [page("Chats", "chats"), page("Files", "files")]),
    ...(logs ? [page("Logs", "logs")] : []),
    page("Settings", "settings", true),
  ];
}

/** The team's colour square and name, with a menu of your teams (a tick on this one) and Create team. */
function TeamSwitcher(props: { teams: MyTeam[]; team: MyTeam; pick: (id: string) => void; everyone: string | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const actions = useTeamActions();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const create = async () => {
    setOpen(false);
    const name = await askText({ title: "Create team", label: "Team name", confirmLabel: "Create team" });
    if (!name) return;
    try {
      props.pick((await actions.create(name)).teamId);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't create the team.");
    }
  };
  return (
    <div className="team-switch" ref={box}>
      <button
        type="button"
        className="team-switch-button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="team-switch-mark" style={{ background: props.team.color ?? DEFAULT_COLOR }} aria-hidden="true">
          {initialsOf(props.team.name)}
        </span>
        <span className="team-switch-name">{props.team.name}</span>
        <TIcon name="chevronDown" size={16} />
      </button>
      {open && (
        <div className="team-switch-menu" role="menu" aria-label="Your teams">
          {[...props.teams]
            .sort((a, b) => Number(b.teamId === props.everyone) - Number(a.teamId === props.everyone))
            .map((t) => (
              <button
                key={t.teamId}
                type="button"
                role="menuitem"
                className="team-switch-item"
                onClick={() => {
                  props.pick(t.teamId);
                  setOpen(false);
                }}
              >
                <span>{t.name}</span>
                {t.teamId === props.team.teamId && <TIcon name="tick" size={16} />}
              </button>
            ))}
          {/* Brévane is the one team in this demo: a new team would exist only in this tab, so Create team stays with the extra screens. */}
          {!extrasHidden() && (
            <button
              type="button"
              role="menuitem"
              className="team-switch-item team-switch-create"
              onClick={() => void create()}
            >
              <TIcon name="plus" size={16} />
              <span>Create team</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
