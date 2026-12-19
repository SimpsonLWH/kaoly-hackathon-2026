import { useState } from "react";
import { AppMark } from "./brand-icon";
import { type MyTeam, type TeamAccount, useTeamAccountActions, useTeamAccounts, useTeamView } from "./data/teams";
import { askConfirm } from "./dialogs";
import { TIcon } from "./glyphs";
import { LoadBoundary } from "./load-boundary";
import { errorText } from "./settings-parts";
import { AccountBlock } from "./team-access";
import { Button } from "./ui";

// The Team integrations page: the accounts the team shares, as cards you can open to say who may use them
// (convex/teamsConnections.ts). Only Google and Microsoft accounts can be connected so far, so those are the cards.

const PROVIDER_NAME: Record<string, string> = { google: "Google", microsoft: "Microsoft" };

export function TeamIntegrations(props: { team: MyTeam }) {
  return (
    <LoadBoundary>
      <Body team={props.team} />
    </LoadBoundary>
  );
}

function Body(props: { team: MyTeam }) {
  const { teamId, name } = props.team;
  const accounts = useTeamAccounts(teamId);
  const { details, members } = useTeamView(teamId);
  const actions = useTeamAccountActions();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "connected">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const canManage = details?.abilities.includes("connection.manage") ?? false;

  async function run(go: () => Promise<unknown>) {
    setProblem(null);
    try {
      await go();
    } catch (err) {
      setProblem(errorText(err));
    }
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

  const needle = q.trim().toLowerCase();
  const shown = (accounts ?? []).filter(
    (a) =>
      (tab === "all" || a.status === "active") &&
      (!needle || `${a.accountEmail} ${PROVIDER_NAME[a.provider] ?? a.provider}`.toLowerCase().includes(needle)),
  );
  const current = accounts?.find((a) => a.connectionId === open);

  return (
    <>
      <h1 className="team-page-title">Team integrations</h1>
      <p className="team-lede-inline">Connect and manage integrations for {name}.</p>
      <div className="team-int-bar">
        <label className="team-int-search">
          <TIcon name="search" size={16} />
          <input
            aria-label="Search integrations"
            placeholder="Search"
            value={q}
            maxLength={80}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {canManage && (
          <Button
            kind="glass"
            onClick={() => void run(async () => window.location.assign(await actions.connect(teamId)))}
          >
            Add integration
          </Button>
        )}
      </div>
      <div className="team-int-tabs" role="tablist" aria-label="Show">
        <button type="button" role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>
          All <span className="team-count">{accounts?.length ?? 0}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === "connected"} onClick={() => setTab("connected")}>
          Connected
        </button>
      </div>
      {accounts === undefined && <p className="empty">Loading…</p>}
      {accounts && shown.length === 0 && <p className="empty">No shared accounts yet.</p>}
      <div className="team-int-grid">
        {shown.map((a) => (
          <button
            type="button"
            key={a.connectionId}
            className="team-int-card"
            aria-expanded={open === a.connectionId}
            onClick={() => setOpen(open === a.connectionId ? null : a.connectionId)}
          >
            <span className="brand-tile accounts-logo" aria-hidden="true">
              <AppMark slug={a.provider} name={PROVIDER_NAME[a.provider] ?? a.provider} size={26} />
            </span>
            <span className="team-int-text">
              <span className="team-int-name">{PROVIDER_NAME[a.provider] ?? a.provider}</span>
              <span className="team-int-detail">{a.accountEmail}</span>
            </span>
          </button>
        ))}
      </div>
      {current && members && (
        <AccountBlock
          account={current}
          members={members}
          onMode={(mode, userIds) => void run(() => actions.setAccess(current.connectionId, mode, userIds))}
          onDisconnect={() => void disconnect(current)}
        />
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
