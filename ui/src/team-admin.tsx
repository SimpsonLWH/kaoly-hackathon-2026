import type { Id } from "./backend/data-model";
import {
  type MyTeam,
  type SetupStep,
  useTeamHealth,
  useTeamSetup,
  useTeamSetupActions,
  useTeamView,
} from "./data/teams";
import { toast } from "./dialogs";
import { go, type TeamTab } from "./router";
import { Button } from "./ui";

// The admin's two small panels on the Team overview: the first-run checklist and how the team is doing (convex/teamsAdmin.ts). Both show
// only to people who may manage access, and the health panel shows counts: nobody is named against a failure.

const STEPS: Record<SetupStep, { label: string; tab: TeamTab }> = {
  profile: { label: "Add a team photo", tab: "settings" },
  invite: { label: "Invite your people", tab: "members" },
  join_policy: { label: "Choose how people join", tab: "settings" },
  account: { label: "Connect a team account", tab: "integrations" },
  access: { label: "Review who can do what", tab: "settings" },
};

export function TeamAdminPanels(props: { team: MyTeam }) {
  const { details } = useTeamView(props.team.teamId);
  if (!details?.abilities.includes("access.manage")) return null;
  return (
    <>
      <SetupChecklist teamId={props.team.teamId} />
      <TeamHealth teamId={props.team.teamId} />
    </>
  );
}

function SetupChecklist(props: { teamId: Id<"teams"> }) {
  const setup = useTeamSetup(props.teamId, true);
  const actions = useTeamSetupActions();
  if (!setup || setup.dismissed) return null;
  const left = setup.steps.filter((s) => !s.done).length;
  const run = (job: Promise<unknown>) =>
    job.catch((e: unknown) => toast(e instanceof Error ? e.message : "That didn't save."));
  return (
    <section aria-labelledby="team-setup-h">
      <div className="team-section-head">
        <h2 id="team-setup-h" className="team-section-title">
          Set up your team{left > 0 ? <span className="team-count"> · {left} to go</span> : null}
        </h2>
        <Button kind="text" onClick={() => run(actions.dismiss(props.teamId, true))}>
          {setup.allDone ? "Done" : "Hide"}
        </Button>
      </div>
      <ul className="team-steps">
        {setup.steps.map((s) => (
          <li key={s.step} className={s.done ? "team-step done" : "team-step"}>
            <span className="team-step-mark" aria-hidden="true">
              {s.done ? "✓" : ""}
            </span>
            <span className="team-step-label">{STEPS[s.step].label}</span>
            {!s.done && (
              <Button kind="text" onClick={() => go({ name: "team", tab: STEPS[s.step].tab })}>
                Go
              </Button>
            )}
            <Button kind="text" onClick={() => run(actions.mark(props.teamId, s.step, !s.done))}>
              {s.done ? "Undo" : "Mark done"}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function TeamHealth(props: { teamId: Id<"teams"> }) {
  const health = useTeamHealth(props.teamId, true);
  if (!health) return null;
  const jobs = `${health.failedJobs}${health.failedJobsCapped ? "+" : ""}`;
  return (
    <section aria-labelledby="team-health-h">
      <h2 id="team-health-h" className="team-section-title">
        How the team is doing
      </h2>
      <dl className="team-health">
        <div>
          <dt>Accounts to reconnect</dt>
          <dd>{health.connectionsNeedingReconnect}</dd>
        </div>
        <div>
          <dt>Team jobs that failed</dt>
          <dd>{jobs}</dd>
        </div>
        <div>
          <dt>App versions</dt>
          <dd>
            {health.versions.length === 0
              ? "None reported yet"
              : health.versions.map((v) => `${v.version} (${v.count})`).join(", ")}
            {health.unknownVersion > 0
              ? ` · ${plural(health.unknownVersion, "person hasn't", "people haven't")} reported`
              : ""}
          </dd>
        </div>
      </dl>
      {health.behind.length > 0 && (
        <p className="row-detail">
          Behind the latest version ({health.newestVersion}):{" "}
          {health.behind.map((p) => `${p.name ?? "Someone"} (${p.version})`).join(", ")}.
        </p>
      )}
    </section>
  );
}
