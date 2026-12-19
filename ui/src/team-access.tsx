import { useQueries } from "./backend/react";
import { type ReactNode, useMemo, useState } from "react";
import type { Id } from "./backend/data-model";
import { AppMark } from "./brand-icon";
import { api } from "./data/backend";
import {
  type AccountMode,
  type TeamAccount,
  type TeamMember,
  type TeamRole,
  useAccessRules,
  useMyTeams,
  useSetRule,
  useTeamAccountActions,
  useTeamAccounts,
  useTeamView,
} from "./data/teams";
import { askConfirm } from "./dialogs";
import { PRODUCT_NAME } from "./google-connections-model";
import { go } from "./router";
import { errorText, Group, RemoveButton, Row, Switch } from "./settings-parts";
import { Button, Segmented } from "./ui";

// Settings → Team: the accounts the team shares (sales@, a team calendar) and who may do what in the team
// (convex/teamsConnections.ts, convex/teamsAccess.ts). Built from the same Group, Row and Segmented parts as the rest of the page.

const MODE_LABEL: Record<AccountMode, string> = {
  all: "Everyone",
  restricted: "Some people",
  routinesOnly: "Routines",
};
const MODE_FOOT: Record<AccountMode, string> = {
  all: "Everyone on the team can have their AI employee use this account.",
  restricted: "Only the people you pick can have their AI employee use this account.",
  routinesOnly: "Only the team's routines use it. Nobody's own chat does.",
};
const PROVIDER_NAME: Record<string, string> = { google: "Google", microsoft: "Microsoft" };

function useRun() {
  const [problem, setProblem] = useState<string | null>(null);
  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
  }
  return { problem, run };
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p className="problem" role="alert">
      {text}
    </p>
  ) : null;
}

function accountDetail(a: TeamAccount): string {
  const provider = PROVIDER_NAME[a.provider] ?? a.provider;
  if (a.status === "needs_reconnect") return `${provider}. Needs to be connected again.`;
  if (a.status !== "active") return `${provider}. Disconnecting…`;
  const products = a.products.map((p) => PRODUCT_NAME[p as keyof typeof PRODUCT_NAME] ?? p);
  return products.length ? `${provider}: ${products.join(", ")}` : provider;
}

export function TeamAccountsGroup(props: { teamId: Id<"teams">; canManage: boolean; members: TeamMember[] }) {
  const { teamId } = props;
  const accounts = useTeamAccounts(teamId);
  const actions = useTeamAccountActions();
  const { problem, run } = useRun();
  const [busy, setBusy] = useState(false);

  async function connect() {
    setBusy(true);
    await run(async () => {
      window.location.assign(await actions.connect(teamId));
    });
    setBusy(false);
  }

  async function disconnect(a: TeamAccount) {
    const ok = await askConfirm({
      title: `Disconnect ${a.accountEmail}?`,
      body: "Nobody on the team can use it any more. You can connect it again later.",
      confirmLabel: "Disconnect",
      danger: true,
    });
    if (ok) await run(() => actions.disconnect(a.connectionId));
  }

  if (accounts === undefined) return null;
  if (accounts.length === 0 && !props.canManage) return null;
  return (
    <Group
      title="Team accounts"
      foot="Shared accounts belong to the team. Your AI employee uses them on your say-so, and never touches anyone's own accounts."
    >
      {accounts.map((a) => (
        <AccountBlock
          key={a.connectionId}
          account={a}
          members={props.members}
          onMode={(mode, userIds) => void run(() => actions.setAccess(a.connectionId, mode, userIds))}
          onDisconnect={() => void disconnect(a)}
        />
      ))}
      {accounts.length === 0 && <p className="empty">No shared accounts yet.</p>}
      {props.canManage && (
        <Row label="Connect an account" detail="One everyone on the team can use, like sales@ or a team calendar.">
          <Button kind="glass" onClick={() => void connect()} disabled={busy}>
            Connect
          </Button>
        </Row>
      )}
      <Problem text={problem} />
    </Group>
  );
}

export function AccountBlock(props: {
  account: TeamAccount;
  members: TeamMember[];
  onMode: (mode: AccountMode, userIds?: Id<"users">[]) => void;
  onDisconnect: () => void;
}) {
  const a = props.account;
  const picked = new Set(a.userIds);
  function toggle(userId: Id<"users">, on: boolean) {
    const next = new Set(picked);
    if (on) next.add(userId);
    else next.delete(userId);
    props.onMode("restricted", [...next]);
  }
  return (
    <article className="team-account" aria-label={a.accountEmail}>
      <div className="team-member-head">
        <span className="brand-tile accounts-logo" aria-hidden="true">
          <AppMark slug={a.provider} name={PROVIDER_NAME[a.provider] ?? a.provider} size={26} />
        </span>
        <div className="settings-row-text">
          <span className="settings-label">{a.accountEmail}</span>
          <span className="row-detail">{accountDetail(a)}</span>
        </div>
        {a.canManage && <RemoveButton label={`Disconnect ${a.accountEmail}`} onClick={props.onDisconnect} />}
      </div>
      {a.canManage ? (
        <>
          <Segmented
            id={`mode-${a.connectionId}`}
            value={a.mode}
            options={(["all", "restricted", "routinesOnly"] as const).map((m) => ({ value: m, label: MODE_LABEL[m] }))}
            onChange={(m) => props.onMode(m, m === "restricted" ? [...picked] : undefined)}
            label={`Who can use ${a.accountEmail}`}
          />
          <p className="row-detail team-account-foot">{MODE_FOOT[a.mode]}</p>
          {a.mode === "restricted" &&
            props.members.map((m) => (
              <Row
                key={m.userId}
                label={m.name ?? m.email ?? "Someone"}
                detail={m.name ? (m.email ?? undefined) : undefined}
              >
                <Switch
                  label={`${m.name ?? m.email ?? "They"} can use ${a.accountEmail}`}
                  on={picked.has(m.userId)}
                  onChange={(on) => toggle(m.userId, on)}
                />
              </Row>
            ))}
        </>
      ) : (
        <p className="row-detail team-account-foot">{MODE_FOOT[a.mode]}</p>
      )}
    </article>
  );
}

// ---- Who may do what ----

export const ABILITY_LABEL: Record<string, string> = {
  "access.manage": "Change these rules",
  "access.read": "See these rules",
  "audit_log.manage": "Manage the activity log",
  "audit_log.read": "See the activity log",
  "billing.manage": "See and change the team plan and billing",
  "connection.manage": "Connect and manage team accounts",
  "deck_template.create": "Add deck templates",
  "deck_template.manage": "Manage deck templates",
  "domain.associate": "Add work email domains",
  "installable_routine.create": "Make routines others can install",
  "installable_routine.delete": "Delete routines others can install",
  "installable_routine.edit": "Edit routines others can install",
  "installable_routine.set_auto_install": "Set routines to install for everyone",
  "member.approve_request": "Decide who asks to join",
  "member.invite": "Invite people",
  "member.view_secondary_accounts": "See people's other addresses",
  "skill.create": "Add skills",
  "skill.delete": "Delete skills",
  "skill.edit": "Edit skills",
  "skill.install": "Install skills",
  "skill.read": "See skills",
  "skill.self_install": "Install skills for themselves",
  "skill.use": "Use skills",
  "team.manage": "Change the team name, look and sharing level",
  "team_routine.create": "Make team routines",
  "team_routine.edit": "Edit team routines",
  "team_routine.share": "Share routines with the team",
};

const ROLE_OPTIONS: { value: TeamRole; label: string }[] = [
  { value: "member", label: "Members" },
  { value: "admin", label: "Admins" },
  { value: "owner", label: "Owner" },
];

export function AccessRulesGroup(props: {
  teamId: Id<"teams">;
  myRole: TeamRole;
  canManage: boolean;
  /** More rows at the end of the same card. */
  extra?: ReactNode;
}) {
  const rules = useAccessRules(props.teamId, true);
  const setRule = useSetRule();
  const { problem, run } = useRun();
  if (!rules) return null;
  return (
    <Group
      title="Who can do what"
      foot={
        props.canManage
          ? "Pick the lowest role that can do each thing. Only the owner can change the owner-only ones."
          : "The lowest role that can do each thing."
      }
    >
      {rules.map((r) => {
        const label = ABILITY_LABEL[r.ability] ?? r.ability;
        // An admin can't touch the owner level, or the rule that governs these rules (the backend refuses it too).
        const locked =
          props.myRole !== "owner" &&
          (r.ability === "access.manage" || r.currentRole === "owner" || r.defaultRole === "owner");
        const options = props.myRole === "owner" ? ROLE_OPTIONS : ROLE_OPTIONS.filter((o) => o.value !== "owner");
        return (
          <Row key={r.ability} label={label} stacked={props.canManage && !locked}>
            {props.canManage && !locked ? (
              <Segmented
                id={`rule-${r.ability}`}
                value={r.currentRole}
                options={options}
                onChange={(role) => void run(() => setRule(props.teamId, r.ability, role))}
                label={label}
              />
            ) : (
              <span className="row-detail">{ROLE_OPTIONS.find((o) => o.value === r.currentRole)?.label}</span>
            )}
          </Row>
        );
      })}
      {props.extra}
      <Problem text={problem} />
    </Group>
  );
}

// ---- One account's own screen: /team/accounts/<account id> ----

/** Who may use one shared account, on a page of its own (what a link to one account opens). Finds the account among your teams. */
export function TeamAccountAccess(props: { id: string }) {
  const teams = useMyTeams();
  const queries = useMemo(
    () =>
      Object.fromEntries(
        (teams ?? []).map((t) => [t.teamId, { query: api.teamsConnections.listForTeam, args: { teamId: t.teamId } }]),
      ),
    [teams],
  );
  const found = useQueries(queries) as Record<string, TeamAccount[] | Error | undefined>;
  const back = (
    <Button kind="text" onClick={() => go({ name: "team" })}>
      Back to Team
    </Button>
  );
  if (teams === undefined) return <p className="empty">Loading…</p>;
  const teamId = teams.find((t) => {
    const list = found[t.teamId];
    return Array.isArray(list) && list.some((a) => a.connectionId === props.id);
  })?.teamId;
  const waiting = teams.some((t) => found[t.teamId] === undefined);
  if (!teamId) {
    return waiting ? (
      <p className="empty">Loading…</p>
    ) : (
      <>
        <p className="empty">That account isn't here any more, or you can't see it.</p>
        {back}
      </>
    );
  }
  return (
    <>
      {back}
      <AccountAccessBody teamId={teamId} id={props.id} />
    </>
  );
}

function AccountAccessBody(props: { teamId: Id<"teams">; id: string }) {
  const accounts = useTeamAccounts(props.teamId);
  const { members } = useTeamView(props.teamId);
  const actions = useTeamAccountActions();
  const { problem, run } = useRun();
  const account = accounts?.find((a) => a.connectionId === props.id);
  if (!account || !members) return <p className="empty">Loading…</p>;
  return (
    <Group title="Who can use this account" foot="Changes apply straight away, even to a job that is already waiting.">
      <AccountBlock
        account={account}
        members={members}
        onMode={(mode, userIds) => void run(() => actions.setAccess(account.connectionId, mode, userIds))}
        onDisconnect={() =>
          void run(async () => {
            const ok = await askConfirm({
              title: `Disconnect ${account.accountEmail}?`,
              body: "Nobody on the team can use it any more. You can connect it again later.",
              confirmLabel: "Disconnect",
              danger: true,
            });
            if (!ok) return;
            await actions.disconnect(account.connectionId);
            go({ name: "team" });
          })
        }
      />
      <Problem text={problem} />
    </Group>
  );
}
