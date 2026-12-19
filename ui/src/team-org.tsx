import { type ReactNode, useEffect, useState } from "react";
import {
  type MyOrg,
  matchesSearch,
  useDomainClaims,
  useMembersPage,
  useMyOrg,
  useOrgActions,
  useOrgAdminActions,
  useWorkspaceSetup,
  useWorkspaceStatus,
} from "./data/orgs";
import { type MyTeam, ROLE_LABEL, useMyUserId, useTeamView } from "./data/teams";
import { enabled } from "./features";
import { TIcon } from "./glyphs";
import { errorText } from "./settings-parts";
import { initialsOf } from "./team-members";
import { Button } from "./ui";
import { WorkspacePeople } from "./workspace-people";

// The company's organisation: one big team of everyone at the work address, with flat teams inside it. Its people page is searched and
// shown 50 at a time, because a company can have thousands. Nothing is invited here: people come in with their work address.

/** The id of the team that holds the whole company, once you are in an organisation. */
export function useEveryoneTeamId(): string | null {
  const org = useMyOrg();
  return org?.state === "member" ? org.everyoneTeamId : null;
}

/** How an admin lets the company's people connect Google: the code to allow in Google's Admin console, the steps and what is asked. */
export function WorkspaceSetupCard() {
  const setup = useWorkspaceSetup(true);
  const status = useWorkspaceStatus(true);
  if (!setup) return null;
  return (
    <section className="team-org-start" aria-label="Google setup for your company">
      <h3>Let your people connect Google</h3>
      <p>
        If your company limits which apps can use Google, people see "Access blocked" when they connect. Allow Kaoly
        once here and it is fixed for everyone. Each person still says yes for themselves.
      </p>
      {status && status.blocked > 0 && (
        <p role="status">
          {status.blocked === 1 ? "1 person was" : `${status.blocked} people were`} blocked and{" "}
          {status.blocked === 1 ? "hasn't" : "haven't"} connected since.
        </p>
      )}
      {setup.clientId ? (
        <p>
          Client ID to allow: <code>{setup.clientId}</code>
        </p>
      ) : (
        <p>The client ID isn't available yet.</p>
      )}
      <ol>
        {setup.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <details>
        <summary>Permissions Kaoly asks for</summary>
        <ul>
          {setup.scopes.map((scope) => (
            <li key={scope}>
              <code>{scope}</code>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** Name and domains of the company. Shown to org admins only; the server checks again on every call. */
function OrgSettings(props: { org: Extract<MyOrg, { state: "member" }> }) {
  const { org } = props;
  const actions = useOrgAdminActions();
  const claims = useDomainClaims(true);
  const [name, setName] = useState(org.name);
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmDomain, setConfirmDomain] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setProblem(null);
    try {
      await fn();
      after?.();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const by = (d: string) => claims?.find((c) => c.domain === d)?.addedByName;
  return (
    <section className="team-org-start" aria-label="Company settings">
      <form
        className="team-org-field"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && name.trim() !== org.name && !busy) void run(() => actions.rename(name.trim()));
        }}
      >
        <span>Company name</span>
        <input value={name} maxLength={80} aria-label="Company name" onChange={(e) => setName(e.target.value)} />
        <Button kind="secondary" type="submit" disabled={busy || !name.trim() || name.trim() === org.name}>
          Rename
        </Button>
      </form>
      <div className="team-org-field">
        <span>Email domains</span>
        <ul>
          {org.domains.map((d) => (
            <li key={d}>
              @{d}
              {by(d) ? ` (added by ${by(d)})` : ""}{" "}
              {org.domains.length > 1 &&
                (confirmDomain === d ? (
                  <>
                    {`Remove @${d}? `}
                    <Button
                      kind="secondary"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => actions.removeDomain(d),
                          () => setConfirmDomain(null),
                        )
                      }
                    >
                      Yes, remove
                    </Button>{" "}
                    <Button kind="secondary" disabled={busy} onClick={() => setConfirmDomain(null)}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button
                    kind="secondary"
                    disabled={busy}
                    aria-label={`Remove ${d}`}
                    onClick={() => setConfirmDomain(d)}
                  >
                    Remove
                  </Button>
                ))}
            </li>
          ))}
        </ul>
      </div>
      <form
        className="team-org-field"
        onSubmit={(e) => {
          e.preventDefault();
          if (domain.trim() && !busy)
            void run(
              () => actions.addDomain(domain.trim()),
              () => setDomain(""),
            );
        }}
      >
        <span>Add a domain you have a work address at</span>
        <input
          value={domain}
          aria-label="New domain"
          placeholder="example.com"
          onChange={(e) => setDomain(e.target.value)}
        />
        <Button kind="secondary" type="submit" disabled={busy || !domain.trim()}>
          Add domain
        </Button>
      </form>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}

export function OrgMembers(props: { team: MyTeam; headerAction?: ReactNode }) {
  const { team } = props;
  const org = useMyOrg();
  const admin = org?.state === "member" && (org.role === "owner" || org.role === "admin");
  const owner = org?.state === "member" && org.role === "owner";
  const adminActions = useOrgAdminActions();
  const [problem, setProblem] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const [confirmUser, setConfirmUser] = useState<string | null>(null);
  const act = async (fn: () => Promise<unknown>) => {
    if (acting) return;
    setActing(true);
    setProblem(null);
    try {
      await fn();
      setConfirmUser(null);
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setActing(false);
    }
  };
  const { details } = useTeamView(team.teamId);
  const me = useMyUserId();
  const { members, more, loadingMore, loadMore } = useMembersPage(team.teamId, true);
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;
  // While someone is searching, keep reading pages until the list ends, so a match anywhere in the company is found.
  useEffect(() => {
    if (searching && more) loadMore();
  }, [searching, more, loadMore]);
  const shown = (members ?? []).filter((m) => matchesSearch(m, query));
  return (
    <>
      <div className="team-members-head">
        <div>
          <h1 className="team-page-title">Everyone</h1>
          <p className="team-lede">
            Everyone at your company.
            {details ? ` ${details.memberCount} of ${details.maxMembers}.` : ""}
          </p>
        </div>
        {props.headerAction}
      </div>
      {org?.state === "member" && admin && <OrgSettings key={org.name} org={org} />}
      {org?.state === "member" && admin && <WorkspaceSetupCard />}
      {org?.state === "member" && admin && enabled("workspace-directory") && <WorkspacePeople />}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <label className="team-search">
        <TIcon name="search" size={16} />
        <input
          type="search"
          placeholder="Search people"
          aria-label="Search people"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {members === undefined ? (
        <p className="empty">Loading…</p>
      ) : shown.length === 0 && !more ? (
        <p className="empty">{searching ? "No one matches that." : "No one here yet."}</p>
      ) : (
        <table className="team-table">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col" className="team-col-email">
                Email
              </th>
              <th scope="col">Role</th>
              {admin && <th scope="col">Manage</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => {
              const who = m.name ?? m.email ?? "Someone";
              return (
                <tr key={m.userId}>
                  <td>
                    <span className="team-who">
                      <span className="team-avatar small" aria-hidden="true">
                        {initialsOf(m.name ?? m.email)}
                      </span>
                      {who}
                      {m.userId === me ? " (you)" : ""}
                    </span>
                  </td>
                  <td className="team-col-email">{m.email}</td>
                  <td>
                    <span className="team-role">
                      {m.role === "owner" && <TIcon name="crown" size={12} />}
                      {ROLE_LABEL[m.role]}
                    </span>
                  </td>
                  {admin && (
                    <td>
                      {m.userId !== me && m.role !== "owner" && (
                        <>
                          {owner && (
                            <Button
                              kind="secondary"
                              disabled={acting}
                              onClick={() =>
                                void act(() => adminActions.setRole(m.userId, m.role === "admin" ? "member" : "admin"))
                              }
                            >
                              {m.role === "admin" ? `Make ${who} a member` : `Make ${who} an admin`}
                            </Button>
                          )}
                          {(owner || m.role !== "admin") &&
                            (confirmUser === m.userId ? (
                              <>
                                {`Remove ${who} from the company? `}
                                <Button
                                  kind="secondary"
                                  disabled={acting}
                                  onClick={() => void act(() => adminActions.removeMember(m.userId))}
                                >
                                  Yes, remove
                                </Button>{" "}
                                <Button kind="secondary" disabled={acting} onClick={() => setConfirmUser(null)}>
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button kind="secondary" disabled={acting} onClick={() => setConfirmUser(m.userId)}>
                                {`Remove ${who}`}
                              </Button>
                            ))}
                        </>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {more && !searching && (
        <div className="team-more">
          <Button kind="secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Show more"}
          </Button>
        </div>
      )}
    </>
  );
}

/** Before you are on a team, when your work address has no organisation yet: set one up for the company. */
export function OrgStart() {
  const org = useMyOrg();
  const actions = useOrgActions();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (org?.state !== "can_create") return null;
  const submit = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await actions.create(name.trim());
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="team-org-start"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() && !busy) void submit();
      }}
    >
      <h2 className="team-org-title">Set up your company</h2>
      <p className="team-lede-inline">
        Everyone with an @{org.domain} address joins on their own, and can then make teams inside it.
      </p>
      <label className="team-org-field">
        <span>Company name</span>
        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </label>
      <Button kind="primary" type="submit" disabled={busy || name.trim().length === 0}>
        Set up
      </Button>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </form>
  );
}

export type { MyOrg };
