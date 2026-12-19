import { useEffect, useState } from "react";
import { call } from "./api";
import { settingChanged } from "./data/analytics";
import {
  type MyInvite,
  type MyTeam,
  mayRemove,
  ROLE_LABEL,
  type TeamMember,
  useMyInvites,
  useMyTeams,
  useMyUserId,
  useTeamActions,
  useTeamView,
} from "./data/teams";
import { askConfirm, askText } from "./dialogs";
import { LoadBoundary } from "./load-boundary";
import { errorText, Group, RemoveButton, Row, Switch } from "./settings-parts";
import { AccessRulesGroup, TeamAccountsGroup } from "./team-access";
import { ContactSharingGroup } from "./team-contact-sharing";
import { TeamInviteCards } from "./team-invites";
import { ActivityGroup, JoinableGroup, JoinRequestsGroup, JoinSettingsGroup } from "./team-joining";
import { leaveConfirm } from "./team-leave";
import { TeamNotesGroup } from "./team-notes";
import { OrgStart } from "./team-org";
import { TeamRoutinesGroup } from "./team-routines";
import { applyTheme, bars, dollars, savedTheme, type Theme } from "./team-settings-model";
import { SharingLevelGroup, SharingSuggestionsGroup } from "./team-sharing-level";
import { Button, Segmented } from "./ui";
import "./team-settings.css";

// Settings → Team (convex/teams.ts), API keys, Plan & billing and Appearance.

interface Usage {
  from: string;
  to: string;
  total: number;
  byPerson: { ownerId: string; name: string; usd: number }[];
  byLabel: { label: string; usd: number }[];
  byDay: { day: string; usd: number }[];
}
interface ApiKey {
  id: string;
  name: string;
  service: string;
  updatedAt: number;
}

const orgApi = {
  usage: (days: number) => call<{ usage: Usage }>("GET", `/v1/assistant/usage?days=${days}`),
};

const keysApi = {
  list: () => call<{ keys: ApiKey[] }>("GET", "/v1/assistant/keys"),
  save: (b: { name: string; service: string; value: string }) => call<{ key: ApiKey }>("POST", "/v1/assistant/keys", b),
  remove: (id: string) => call<unknown>("DELETE", `/v1/assistant/keys/${id}`),
};

function Problem(props: { text: string | null }) {
  return props.text ? (
    <p className="problem" role="alert">
      {props.text}
    </p>
  ) : null;
}

export function TeamSettings(props: { teamId?: string } = {}) {
  // A refused read (teams not switched on for this person) says so in a line instead of leaving a blank page.
  return (
    <LoadBoundary>
      <TeamSettingsBody teamId={props.teamId} />
    </LoadBoundary>
  );
}

function TeamSettingsBody(props: { teamId?: string }) {
  const teams = useMyTeams();
  const invites = useMyInvites();
  const [picked, setPicked] = useState<string | null>(props.teamId ?? null);
  if (teams === undefined || invites === undefined) return <p className="empty">Loading…</p>;
  if (teams.length === 0) return <CreateTeam invites={invites} />;
  const team = teams.find((t) => t.teamId === picked) ?? teams[0];
  if (!team) return null;
  return (
    <>
      {invites.length > 0 && <TeamInviteCards invites={invites} />}
      {teams.length > 1 && (
        <Segmented
          id="team-pick"
          value={team.teamId}
          options={teams.map((t) => ({ value: t.teamId, label: t.name }))}
          onChange={setPicked}
          label="Your teams"
        />
      )}
      <TeamPage key={team.teamId} team={team} />
    </>
  );
}

function CreateTeam(props: { invites: MyInvite[] }) {
  const actions = useTeamActions();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setProblem(null);
    try {
      await actions.create(name.trim());
    } catch (err) {
      setProblem(errorText(err));
    }
  }
  return (
    <>
      {props.invites.length > 0 && <TeamInviteCards invites={props.invites} />}
      <OrgStart />
      <p className="lead settings-lead">
        A team shares what it knows. Your own Pemble keeps your private things private, and uses what the team knows
        when it helps you.
      </p>
      <form className="email-form team-create" onSubmit={create} aria-label="Start a team">
        <input
          aria-label="Team name"
          placeholder="Team name"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button kind="glass" type="submit" disabled={!name.trim()}>
          Start team
        </Button>
      </form>
      <Problem text={problem} />
      <JoinableGroup />
    </>
  );
}

function TeamPage(props: { team: MyTeam }) {
  const { teamId, name } = props.team;
  const me = useMyUserId();
  const actions = useTeamActions();
  const { details, members, invites, canInvite } = useTeamView(teamId);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const role = details?.role ?? props.team.role;
  const owner = role === "owner";
  const can = (ability: string) => details?.abilities.includes(ability) ?? false;

  // One change at a time: the list is live, so a change shows when the backend has it.
  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setNote(null);
    await run(async () => {
      const r = await actions.invite(teamId, email.trim());
      setNote(
        r.notified
          ? "They'll see the invitation the next time they open Pemblo."
          : "They don't have a Pemblo account yet. The invitation is waiting for when they sign up with that address.",
      );
      setEmail("");
    });
  }

  async function leave() {
    const ok = await askConfirm(leaveConfirm(members !== undefined && members.length <= 1));
    if (ok) await run(() => actions.leave(teamId));
  }

  async function makeOwner(m: TeamMember) {
    const ok = await askConfirm({
      title: `Make ${m.name ?? "them"} the owner?`,
      body: "You'll become an admin. Only an owner can delete the team or change roles.",
      confirmLabel: "Make owner",
      danger: true,
    });
    if (ok) await run(() => actions.transfer(teamId, m.userId));
  }

  async function removeMember(m: TeamMember) {
    const ok = await askConfirm({
      title: `Remove ${m.name ?? "them"}?`,
      body: "They stop seeing what the team knows from the next time they look.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (ok) await run(() => actions.remove(teamId, m.userId));
  }

  return (
    <>
      <p className="lead settings-lead">{name}</p>
      <Group
        title="Members"
        foot={
          details
            ? `${details.memberCount} of ${details.maxMembers} people. Admins can invite and remove people.`
            : undefined
        }
      >
        {members === undefined && <p className="empty">Loading…</p>}
        {members?.map((m) => (
          <MemberRow
            key={m.userId}
            m={m}
            mine={m.userId === me}
            owner={owner}
            canLeave={!(owner && members.length > 1 && !members.some((x) => x.userId !== me && x.role === "owner"))}
            canRemove={me !== undefined && mayRemove(role, me, m)}
            onLeave={() => void leave()}
            onRemove={() => void removeMember(m)}
            onAdmin={(on) => void run(() => actions.setRole(teamId, m.userId, on ? "admin" : "member"))}
            onOwner={() => void makeOwner(m)}
          />
        ))}
      </Group>
      {canInvite && (
        <Group title="Invite" foot="They get the invitation in Pemblo and choose to join. It's good for two weeks.">
          <form className="email-form team-invite" onSubmit={invite} aria-label="Invite someone">
            <input
              aria-label="Email"
              placeholder="Email"
              type="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button kind="glass" type="submit" disabled={!email.trim()}>
              Invite
            </Button>
          </form>
          {note && (
            <p className="row-detail" role="status">
              {note}
            </p>
          )}
          {invites?.map((i) => (
            <div className="team-member" key={i.inviteId}>
              <div className="team-member-head">
                <div className="settings-row-text">
                  <span className="settings-label">{i.email}</span>
                  <span className="row-detail">Until {new Date(i.expiresAt).toLocaleDateString()}</span>
                </div>
                <RemoveButton label="Revoke this invite" onClick={() => void run(() => actions.revoke(i.inviteId))} />
              </div>
            </div>
          ))}
        </Group>
      )}
      {owner && (
        <Group
          title="Delete the team"
          foot="Its people and invitations go for everyone. Each person's own threads, story and library stay theirs."
        >
          <Row label="Delete the team">
            <Button
              kind="text"
              onClick={async () => {
                // Nothing is deleted until the owner types the team's name exactly.
                const typed = await askText({
                  title: "Delete the team?",
                  label: `Type "${name}" to delete it. This can't be undone.`,
                  confirmLabel: "Delete team",
                });
                if (typed === null) return;
                if (typed !== name) return setProblem("That isn't the team's name, so nothing was deleted.");
                await run(() => actions.deleteTeam(teamId, typed));
              }}
            >
              Delete
            </Button>
          </Row>
        </Group>
      )}
      <TeamNotesGroup teamId={teamId} />
      <TeamRoutinesGroup teamId={teamId} can={can} />
      <SharingLevelGroup teamId={teamId} canManage={can("team.manage")} />
      <SharingSuggestionsGroup />
      <ContactSharingGroup teamId={teamId} />
      {members && <TeamAccountsGroup teamId={teamId} canManage={can("connection.manage")} members={members} />}
      {can("member.approve_request") && <JoinRequestsGroup teamId={teamId} />}
      {can("access.read") && (
        <JoinSettingsGroup teamId={teamId} canManage={can("access.manage")} canDomains={can("domain.associate")} />
      )}
      {can("access.read") && <AccessRulesGroup teamId={teamId} myRole={role} canManage={can("access.manage")} />}
      <ActivityGroup teamId={teamId} />
      <Problem text={problem} />
    </>
  );
}

function MemberRow(props: {
  m: TeamMember;
  mine: boolean;
  owner: boolean;
  canRemove: boolean;
  canLeave: boolean;
  onLeave: () => void;
  onRemove: () => void;
  onAdmin: (on: boolean) => void;
  onOwner: () => void;
}) {
  const { m } = props;
  const who = m.name ?? m.email ?? "Someone";
  const detail = [ROLE_LABEL[m.role], m.name ? m.email : null].filter(Boolean).join(" · ");
  const changeable = props.owner && !props.mine && m.role !== "owner";
  return (
    <div className="team-member">
      <div className="team-member-head">
        <div className="settings-row-text">
          <span className="settings-label">
            {who}
            {props.mine ? " (you)" : ""}
          </span>
          <span className="row-detail">{detail}</span>
        </div>
        {props.mine && props.canLeave && (
          <Button kind="text" onClick={props.onLeave} label="Leave the team">
            Leave
          </Button>
        )}
        {props.canRemove && <RemoveButton label={`Remove ${who}`} onClick={props.onRemove} />}
      </div>
      {changeable && (
        <div className="team-member-controls">
          <Row label="Admin">
            <Switch label={`${who} is an admin`} on={m.role === "admin"} onChange={props.onAdmin} />
          </Row>
          <Row label="Owner" detail="Hands the team to them. You become an admin.">
            <Button kind="text" onClick={props.onOwner}>
              Make owner
            </Button>
          </Row>
        </div>
      )}
    </div>
  );
}

export function ApiKeySettings() {
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [name, setName] = useState("");
  const [service, setService] = useState("");
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    keysApi
      .list()
      .then((r) => setKeys(r.keys))
      .catch((err: unknown) => setProblem(errorText(err)));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !service.trim() || !value.trim()) return setProblem("Add a name, the service and the key.");
    setProblem(null);
    try {
      const { key } = await keysApi.save({ name: name.trim(), service: service.trim(), value: value.trim() });
      setKeys((l) => [...(l ?? []), key].sort((a, b) => a.name.localeCompare(b.name)));
      setName("");
      setService("");
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      // The key never stays in the page.
      setValue("");
    }
  }

  return (
    <>
      <p className="lead settings-lead">
        Save API keys instead of pasting them into a chat. Pemblo uses a key only for your own jobs and never shows it
        to your Pemble. Keys can't be shown again after saving.
      </p>
      <Group title="API keys">
        {keys === null && !problem && <p className="empty">Loading…</p>}
        {keys?.length === 0 && <p className="empty">No keys yet.</p>}
        {keys?.map((k) => (
          <div className="login-row" key={k.id}>
            <div className="settings-row-text">
              <span className="settings-label">{k.name}</span>
              <span className="row-detail">{k.service}</span>
            </div>
            <span />
            <RemoveButton
              label={`Remove the ${k.name} key`}
              onClick={() =>
                void keysApi
                  .remove(k.id)
                  .then(() => setKeys((l) => l?.filter((x) => x.id !== k.id) ?? l))
                  .catch((err: unknown) => setProblem(errorText(err)))
              }
            />
          </div>
        ))}
      </Group>
      <form className="login-form email-form" onSubmit={save} aria-label="Save an API key" autoComplete="off">
        <input
          aria-label="Name"
          placeholder="Name, for example HubSpot"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          aria-label="Service"
          placeholder="Service, for example hubspot"
          maxLength={40}
          value={service}
          onChange={(e) => setService(e.target.value)}
        />
        <input
          aria-label="Key"
          placeholder="Key"
          type="password"
          maxLength={4000}
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <Button kind="glass" type="submit">
          Save key
        </Button>
      </form>
      <Problem text={problem} />
    </>
  );
}

export function UsageSettings() {
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const [usage, setUsage] = useState<Usage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setUsage(null);
    orgApi
      .usage(Number(days))
      .then((r) => setUsage(r.usage))
      .catch((err: unknown) => setProblem(errorText(err)));
  }, [days]);

  return (
    <>
      <p className="lead settings-lead">
        What Pemblo's work has cost, by person and by what it was for. There's no plan to pay for yet.
      </p>
      <Segmented
        id="usage-days"
        value={days}
        options={[
          { value: "7", label: "7 days" },
          { value: "30", label: "30 days" },
          { value: "90", label: "90 days" },
        ]}
        onChange={setDays}
      />
      {usage === null && !problem && <p className="empty">Loading…</p>}
      {usage && (
        <>
          <p className="usage-total">
            <span className="usage-total-amount">{dollars(usage.total)}</span> since {usage.from}
          </p>
          <UsageBars
            title="By person"
            rows={usage.byPerson.map((p) => ({ key: p.ownerId, label: p.name, usd: p.usd }))}
          />
          <UsageBars
            title="By what it was for"
            rows={usage.byLabel.map((l) => ({ key: l.label, label: l.label, usd: l.usd }))}
          />
        </>
      )}
      <Problem text={problem} />
    </>
  );
}

function UsageBars(props: { title: string; rows: { key: string; label: string; usd: number }[] }) {
  return (
    <Group title={props.title}>
      {props.rows.length === 0 && <p className="empty">Nothing yet.</p>}
      {bars(props.rows).map((r) => (
        <div className="usage-row" key={r.key}>
          <span className="usage-label">{r.label}</span>
          <span className="usage-bar" aria-hidden="true">
            <span style={{ width: `${r.pct}%` }} />
          </span>
          <span className="usage-amount">{dollars(r.usd)}</span>
        </div>
      ))}
    </Group>
  );
}

export function AppearanceSettings() {
  const [theme, setTheme] = useState<Theme>(savedTheme);
  return (
    <Group title="Theme" foot="Remembered on this browser.">
      <Row label="Appearance">
        <Segmented
          id="theme"
          value={theme}
          options={[
            { value: "system", label: "System" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          onChange={(t) => {
            setTheme(t);
            applyTheme(t);
            settingChanged("theme");
          }}
        />
      </Row>
    </Group>
  );
}
