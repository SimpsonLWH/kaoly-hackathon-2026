import { useState } from "react";
import type { Id } from "./backend/data-model";
import { friendlyDate } from "./content-helpers";
import {
  type ActivityItem,
  type JoinPolicy,
  POLICY_LABEL,
  useJoinActions,
  useJoinable,
  useJoinRequests,
  useJoinSettings,
  useMyTeams,
  useTeamActivity,
  useTeamFeed,
} from "./data/teams";
import { askConfirm } from "./dialogs";
import { go } from "./router";
import { errorText, Group, RemoveButton, Row } from "./settings-parts";
import { CardHead } from "./team-general";
import { Button, Segmented } from "./ui";

// Who can join a team and how: the policy, the work-email domains, the people asking, the teams you could join yourself and
// what happened lately (convex/teamsJoin.ts). Built from the same Group, Row and form parts as the rest of Settings → Team.

function TextRow(props: { label: string; detail?: string }) {
  return (
    <div className="team-member">
      <div className="team-member-head">
        <div className="settings-row-text">
          <span className="settings-label">{props.label}</span>
          {props.detail && <span className="row-detail">{props.detail}</span>}
        </div>
      </div>
    </div>
  );
}

const CARD_POLICY: Record<JoinPolicy, string> = {
  invite: "Invite only",
  request: "Request to join",
  open: "Open join",
};

const POLICY_FOOT: Record<JoinPolicy, string> = {
  invite: "People join only when someone invites them.",
  request: "People with a work email at one of your domains can ask to join. An admin decides.",
  open: "People with a work email at one of your domains join straight away.",
};

export function JoinSettingsGroup(props: {
  teamId: Id<"teams">;
  canManage: boolean;
  canDomains: boolean;
  /** The team page's Permissions card, with the title inside it, instead of the plain group. */
  card?: boolean;
}) {
  const { teamId } = props;
  const settings = useJoinSettings(teamId, true);
  const actions = useJoinActions();
  const [domain, setDomain] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }
  if (!settings) return null;
  const domains = (
    <>
      {settings.domains.map((d) => (
        <div className="team-member" key={d}>
          <div className="team-member-head">
            <div className="settings-row-text">
              <span className="settings-label">{d}</span>
              <span className="row-detail">Work email domain</span>
            </div>
            {props.canDomains && (
              <RemoveButton label={`Remove ${d}`} onClick={() => void run(() => actions.removeDomain(teamId, d))} />
            )}
          </div>
        </div>
      ))}
      {props.canDomains && (
        <form
          className="email-form team-invite"
          aria-label="Add a work email domain"
          onSubmit={(e) => {
            e.preventDefault();
            if (!domain.trim()) return;
            void run(async () => {
              await actions.addDomain(teamId, domain.trim());
              setDomain("");
            });
          }}
        >
          <input
            aria-label="Work email domain"
            placeholder="company.com"
            maxLength={120}
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
          />
          <Button kind="glass" type="submit" disabled={!domain.trim()}>
            Add domain
          </Button>
        </form>
      )}
    </>
  );
  const problemLine = problem && (
    <p className="problem" role="alert">
      {problem}
    </p>
  );
  if (props.card) {
    return (
      <section className="settings-group" aria-label="Permissions">
        <div className="team-card team-permissions">
          <CardHead title="Permissions" detail="Control who can join this team." />
          {props.canManage ? (
            <div className="team-radios" role="radiogroup" aria-label="How do people join this team?">
              <p className="settings-label">How do people join this team?</p>
              {(["invite", "request", "open"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={settings.policy === p}
                  className="team-radio"
                  onClick={() => void run(() => actions.setPolicy(teamId, p))}
                >
                  <span className="team-radio-dot" aria-hidden="true" />
                  {CARD_POLICY[p]}
                </button>
              ))}
              <p className="row-detail">{POLICY_FOOT[settings.policy]}</p>
            </div>
          ) : (
            <TextRow label={CARD_POLICY[settings.policy]} detail={POLICY_FOOT[settings.policy]} />
          )}
          {settings.domains.map((d) => (
            <div className="team-member" key={d}>
              <div className="team-member-head">
                <div className="settings-row-text">
                  <span className="settings-label">{d}</span>
                  <span className="row-detail">Work email domain</span>
                </div>
                {props.canDomains && (
                  <RemoveButton label={`Remove ${d}`} onClick={() => void run(() => actions.removeDomain(teamId, d))} />
                )}
              </div>
            </div>
          ))}
          {props.canDomains && (
            <form
              className="email-form team-invite"
              aria-label="Add a work email domain"
              onSubmit={(e) => {
                e.preventDefault();
                if (!domain.trim()) return;
                void run(async () => {
                  await actions.addDomain(teamId, domain.trim());
                  setDomain("");
                });
              }}
            >
              <input
                aria-label="Work email domain"
                placeholder="company.com"
                maxLength={120}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              />
              <Button kind="glass" type="submit" disabled={!domain.trim()}>
                Add domain
              </Button>
            </form>
          )}
          {problemLine}
        </div>
      </section>
    );
  }
  return (
    <Group title="Who can join" foot={POLICY_FOOT[settings.policy]}>
      {props.canManage ? (
        <Segmented
          id="join-policy"
          value={settings.policy}
          options={(["invite", "request", "open"] as const).map((p) => ({ value: p, label: POLICY_LABEL[p] }))}
          onChange={(p) => void run(() => actions.setPolicy(teamId, p))}
          label="Who can join"
        />
      ) : (
        <TextRow label={POLICY_LABEL[settings.policy]} />
      )}
      {domains}
      {problemLine}
    </Group>
  );
}

export function JoinRequestsGroup(props: { teamId: Id<"teams"> }) {
  const requests = useJoinRequests(props.teamId, true);
  const actions = useJoinActions();
  const [problem, setProblem] = useState<string | null>(null);
  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }
  if (!requests || requests.length === 0) return null;
  return (
    <Group title="Asking to join" foot="Approving adds them as a member. Ignoring tells them nothing.">
      {requests.map((r) => {
        const who = r.name ?? r.email ?? "Someone";
        return (
          <div className="team-member" key={r.requestId}>
            <div className="team-member-head">
              <div className="settings-row-text">
                <span className="settings-label">{who}</span>
                <span className="row-detail">{r.name ? r.email : "Asked to join"}</span>
              </div>
              <Button kind="text" onClick={() => void run(() => actions.ignore(r.requestId))} label={`Ignore ${who}`}>
                Ignore
              </Button>
              <Button
                kind="glass"
                onClick={() => void run(() => actions.approve(r.requestId))}
                label={`Approve ${who}`}
              >
                Approve
              </Button>
            </div>
          </div>
        );
      })}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}

/** Teams a person with a work email could join (shown where they have none yet). */
export function JoinableGroup() {
  const teams = useJoinable();
  const actions = useJoinActions();
  const [problem, setProblem] = useState<string | null>(null);
  if (!teams || teams.length === 0) return null;
  return (
    <Group
      title="Teams at your company"
      foot="Asking sends the admins a request. Nothing is shared until they say yes."
    >
      {teams.map((t) => (
        <Row
          key={t.teamId}
          label={t.name}
          detail={`${t.memberCount} ${t.memberCount === 1 ? "person" : "people"}${t.createdByName ? ` · started by ${t.createdByName}` : ""}`}
        >
          <Button
            kind="glass"
            disabled={t.requested}
            onClick={async () => {
              setProblem(null);
              try {
                if (t.policy === "open") {
                  const ok = await askConfirm({
                    title: `Join ${t.name}?`,
                    body: "You'll see what the team knows, and your AI employee will use it when it helps you.",
                    confirmLabel: "Join",
                  });
                  if (!ok) return;
                }
                await actions.join(t.teamId);
              } catch (err) {
                setProblem(errorText(err));
              }
            }}
          >
            {t.requested ? "Asked" : t.policy === "open" ? "Join" : "Ask to join"}
          </Button>
        </Row>
      ))}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </Group>
  );
}

type Words = (who: string, to: string, role: string | null, named: boolean, detail: string | null) => string;
const ACTIVITY_WORDS: Record<string, Words> = {
  created: (who) => `${who} started the team`,
  // The feed names who it went to when they already have an account; an address without one is not shown to the whole team.
  invited: (who, to, _role, named) => (named ? `${who} invited ${to}` : `${who} sent an invitation`),
  invite_revoked: (who, to, _role, named) =>
    named ? `${who} cancelled ${to}'s invitation` : `${who} cancelled an invitation`,
  declined: (who) => `${who} turned down the invitation`,
  deleted: (who) => `${who} deleted the team`,
  disclosure_approved: (who) => `${who} approved sharing something with the team`,
  rule_changed: (who) => `${who} changed who can do what`,
  setup: (who) => `${who} finished setting up the team`,
  team_updated: (who, _to, _role, _named, detail) =>
    detail === "setup" ? `${who} finished setting up the team` : `${who} updated the team`,
  joined: (who) => `${who} joined`,
  left: (who) => `${who} left`,
  removed: (who, to) => `${who} removed ${to}`,
  role_changed: (who, to, role) => `${who} made ${to} ${role === "admin" ? "an admin" : "a member"}`,
  ownership_transferred: (who, to) => `${who} made ${to} the owner`,
  join_requested: (who) => `${who} asked to join`,
  join_approved: (who, to) => `${who} approved ${to}`,
  join_ignored: (who, to) => `${who} ignored ${to}'s request`,
  join_policy_changed: (who) => `${who} changed who can join`,
  domain_added: (who) => `${who} added a work email domain`,
  team_account_used: (who) => `${who} used a team account`,
  domain_removed: (who) => `${who} removed a work email domain`,
  // A line of the Brévane feed (/api/feed): the feed's own label, after who did it.
  feed: (who, _to, _role, _named, detail) => (detail ? (detail.startsWith(who) ? detail : `${who}: ${detail}`) : who),
  pemble_updated: (who, _to, _role, _named, detail) => `${who} updated their AI employee: ${detail || "AI employee"}`,
};

export function activityLine(item: ActivityItem): string {
  const who = item.actorName ?? "Someone";
  const to = item.targetName ?? "someone";
  const words = ACTIVITY_WORDS[item.kind] ?? ((w: string) => `${w} changed something`);
  return words(who, to, item.role, item.targetName !== null, item.detail ?? null);
}

export function ActivityGroup(props: { teamId: Id<"teams"> }) {
  const items = useTeamActivity(props.teamId);
  if (!items || items.length === 0) return null;
  return (
    <Group title="Lately">
      {items.map((i) => (
        <TextRow key={i.id} label={activityLine(i)} detail={friendlyDate(i.at)} />
      ))}
      <Row label="See everything">
        <Button kind="text" onClick={() => go({ name: "team-activity", id: props.teamId })}>
          See all
        </Button>
      </Row>
    </Group>
  );
}

/** Everything that happened on one team, newest first. */
export function TeamActivityPage(props: { teamId: Id<"teams"> }) {
  const teams = useMyTeams();
  const back = (
    <Button kind="text" onClick={() => go({ name: "team" })}>
      Back to Team
    </Button>
  );
  if (teams === undefined) return <p className="empty">Loading…</p>;
  const team = teams.find((t) => t.teamId === props.teamId);
  // Only a team you are on is asked for: a stale link or someone else's team never reaches the feed.
  if (!team)
    return (
      <>
        {back}
        <p className="empty">You can't see this team's activity.</p>
      </>
    );
  return <ActivityFeed teamId={props.teamId} name={team.name} back={back} />;
}

function ActivityFeed(props: { teamId: Id<"teams">; name: string; back: React.ReactNode }) {
  const feed = useTeamFeed(props.teamId);
  const name = props.name;
  return (
    <>
      {props.back}
      <Group title={name ? `${name}: what happened` : "What happened"}>
        {feed.items === undefined && <p className="empty">Loading…</p>}
        {feed.items?.length === 0 && <p className="empty">Nothing has happened yet.</p>}
        {feed.items?.map((i) => (
          <TextRow key={i.id} label={activityLine(i)} detail={friendlyDate(i.at)} />
        ))}
        {feed.more && (
          <Row label="">
            <Button kind="glass" onClick={feed.loadMore} disabled={feed.loading}>
              {feed.loading ? "Loading…" : "Show older"}
            </Button>
          </Row>
        )}
      </Group>
    </>
  );
}
