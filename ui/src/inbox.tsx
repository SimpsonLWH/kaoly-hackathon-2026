import { useMemo, useState } from "react";
import { timeAgo } from "./content-helpers";
import { useRunLog } from "./data/logs";

// Logs (what the agents did, filtered by action), which Settings links to. Logs reads your runs live from Convex (data/logs.ts).

export function LogsPage() {
  const [action, setAction] = useState("");
  const all = useRunLog();
  // The chosen action stays a choice even when no run has it any more (a run finished while you watched), so
  // the menu always shows what the list is filtered by.
  const actions = useMemo(
    () => [...new Set([...(all ?? []).map((e) => e.action), ...(action ? [action] : [])])],
    [all, action],
  );
  const entries = all && (action ? all.filter((e) => e.action === action) : all);

  return (
    <main className="page content-page">
      <header className="page-header">
        <h1>Logs</h1>
      </header>
      <p className="lead">
        Everything your AI employees did for you: saved logins used, changes to your story and each job&apos;s steps. Names
        of things, never what was typed or read.
      </p>
      <label className="content-label">
        Action
        <select className="content-select" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </label>
      {!entries && <p className="empty">Loading…</p>}
      {entries?.length === 0 && <p className="empty">Nothing logged{action ? ` for ${action}` : ""} yet.</p>}
      {entries && entries.length > 0 && (
        <ul className="content-rows log-rows">
          {entries.map((e) => (
            <li key={e.id} className="content-row-static">
              <span className="content-row-title">
                {e.action} · {e.target}
              </span>
              <span className="content-row-meta">
                {e.who} · {e.outcome} · {timeAgo(e.at, Date.now())}
              </span>
              {e.steps.length > 0 && (
                <ul className="log-steps">
                  {e.steps.map((step) => (
                    <li key={step.id} className="content-row-meta">
                      {step.text}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
