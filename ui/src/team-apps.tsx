import { useEffect, useState } from "react";
import { call } from "./api";
import { AppMark } from "./brand-icon";
import { askConfirm } from "./dialogs";
import { errorText, Group, RemoveButton } from "./settings-parts";
import { useSingleFlight } from "./single-flight";
import { appStatusText, disconnectMemberCopy, type TeamApp } from "./team-apps-model";
import { Button } from "./ui";

// Settings → Team: apps the team connects once for everyone. Everyone sees the names and status; only admins
// connect, disconnect, or see each person's connections (and disconnect one of theirs, after a confirm).

interface Person {
  ownerId: string;
  name: string;
  apps: TeamApp[];
}

export const teamAppsApi = {
  apps: () => call<{ apps: TeamApp[]; available: { slug: string; name: string }[] }>("GET", "/v1/assistant/org/apps"),
  connect: (slug: string) => call<{ url: string }>("POST", "/v1/assistant/org/apps", { slug }),
  disconnect: (slug: string) => call<unknown>("DELETE", `/v1/assistant/org/apps/${encodeURIComponent(slug)}`),
  people: () => call<{ people: Person[] }>("GET", "/v1/assistant/org/connections"),
  disconnectMember: (ownerId: string, slug: string) =>
    call<unknown>(
      "POST",
      `/v1/assistant/org/members/${encodeURIComponent(ownerId)}/apps/${encodeURIComponent(slug)}/disconnect`,
      { confirm: true },
    ),
};

export function TeamApps(props: { admin: boolean }) {
  const [apps, setApps] = useState<TeamApp[] | null>(null);
  const [available, setAvailable] = useState<{ slug: string; name: string }[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  const load = () => {
    teamAppsApi
      .apps()
      .then((r) => {
        setApps(r.apps);
        setAvailable(r.available);
      })
      .catch((err: unknown) => setProblem(errorText(err)));
    if (props.admin)
      teamAppsApi
        .people()
        .then((r) => setPeople(r.people))
        .catch((err: unknown) => setProblem(errorText(err)));
  };
  useEffect(() => {
    load();
  }, [props.admin]);

  // The sign-in opens in its own tab, as the integrations page does. Refresh afterwards to see the result.
  // One connect at a time: the pressed button shows busy and the others wait.
  const { busy, run } = useSingleFlight();
  function connect(slug: string) {
    return run(slug, async () => {
      const win = window.open("", "_blank");
      try {
        const { url } = await teamAppsApi.connect(slug);
        if (win) win.location.href = url;
        else location.assign(url);
      } catch (err) {
        win?.close();
        setProblem(errorText(err));
      }
    });
  }

  async function disconnectTeamApp(app: TeamApp) {
    const ok = await askConfirm({
      title: `Disconnect ${app.name} for the team?`,
      body: "Team routines that use it stop until an admin connects it again.",
      confirmLabel: "Disconnect",
      danger: true,
    });
    if (!ok) return;
    try {
      await teamAppsApi.disconnect(app.slug);
      load();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  async function disconnectMember(person: Person, app: TeamApp) {
    const copy = disconnectMemberCopy(person.name, app.name);
    const ok = await askConfirm({ ...copy, confirmLabel: "Disconnect", danger: true });
    if (!ok) return;
    try {
      await teamAppsApi.disconnectMember(person.ownerId, app.slug);
      load();
    } catch (err) {
      setProblem(errorText(err));
    }
  }

  return (
    <>
      <Group
        title="Apps for the team"
        foot={
          props.admin
            ? "Connect an app once and every teammate's shared routines can use it. Only admins connect or disconnect."
            : "Routines your team shares can use these apps. Only admins can change them."
        }
      >
        {apps === null && !problem && <p className="empty">Loading…</p>}
        {apps?.length === 0 && <p className="empty">No team apps yet.</p>}
        {apps?.map((app) => (
          <div className="login-row" key={app.slug}>
            <div className="settings-row-text">
              <span className="settings-label team-app-name">
                <span className="brand-tile" aria-hidden="true">
                  <AppMark slug={app.slug} name={app.name} size={18} />
                </span>
                {app.name}
              </span>
              <span className="row-detail">{appStatusText(app)}</span>
            </div>
            <span />
            {props.admin && (
              <RemoveButton label={`Disconnect ${app.name} for the team`} onClick={() => void disconnectTeamApp(app)} />
            )}
          </div>
        ))}
        {props.admin &&
          available.map((a) => (
            <div className="login-row" key={`add-${a.slug}`}>
              <div className="settings-row-text">
                <span className="settings-label team-app-name">
                  <span className="brand-tile" aria-hidden="true">
                    <AppMark slug={a.slug} name={a.name} size={18} />
                  </span>
                  {a.name}
                </span>
              </div>
              <span />
              <Button kind="secondary" disabled={busy !== null} onClick={() => void connect(a.slug)}>
                {busy === a.slug ? "Opening…" : "Connect for the team"}
              </Button>
            </div>
          ))}
        {props.admin && (
          <div className="login-row">
            <span />
            <span />
            <Button kind="text" onClick={load}>
              Refresh
            </Button>
          </div>
        )}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
      </Group>
      {props.admin && (
        <Group
          title="Each person's connections"
          foot="Only admins see this. Disconnecting someone's app stops their routines and chats from using it."
        >
          {people.map((p) => (
            <div key={p.ownerId}>
              <p className="settings-label">{p.name}</p>
              {p.apps.length === 0 && <p className="empty">Nothing connected.</p>}
              {p.apps.map((app) => (
                <div className="login-row" key={`${p.ownerId}:${app.slug}`}>
                  <div className="settings-row-text">
                    <span className="settings-label team-app-name">
                      <span className="brand-tile" aria-hidden="true">
                        <AppMark slug={app.slug} name={app.name} size={18} />
                      </span>
                      {app.name}
                    </span>
                    <span className="row-detail">{appStatusText(app)}</span>
                  </div>
                  <span />
                  <RemoveButton
                    label={`Disconnect ${app.name} for ${p.name}`}
                    onClick={() => void disconnectMember(p, app)}
                  />
                </div>
              ))}
            </div>
          ))}
        </Group>
      )}
    </>
  );
}
