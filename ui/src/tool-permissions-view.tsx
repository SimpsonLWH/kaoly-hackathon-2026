import type { ReactNode } from "react";
import { splitTools, type ToolRow, toolTitle } from "./tool-modes-model";
import "./settings-modal.css";
import "./tool-permissions.css";

// Settings → Permissions: every action your assistant can take, and whether it runs without asking. Anything that sends or posts waits
// for your Go unless you allow it here; Revoke puts it back to asking. Shown when the "tool-permissions" feature is on.

export type ToolPermissionsViewProps = {
  /** Null while loading. */
  rows: ToolRow[] | null;
  problem?: string | null;
  busy: ReadonlySet<string>;
  onAllow: (row: ToolRow) => void;
  onRevoke: (row: ToolRow) => void;
  /** Inside the Settings dialog: the lists only, with no page title. */
  embedded?: boolean;
  /** An optional mark at the start of each row (the landing page shows each action's app). Absent in the app. */
  rowMark?: (row: ToolRow) => ReactNode;
};

function Rows({ rows, props }: { rows: ToolRow[]; props: ToolPermissionsViewProps }) {
  return (
    <ul className="accounts-card tool-card">
      {rows.map((row) => {
        const on = row.mode === "always_allow";
        const working = props.busy.has(row.tool);
        return (
          <li key={row.tool} className="accounts-row tool-row">
            {props.rowMark?.(row)}
            <div className="accounts-text">
              <span className="accounts-name">{toolTitle(row)}</span>
              <span className="accounts-line">{on ? "Runs without asking you" : "Waits for your Go"}</span>
            </div>
            <div className="accounts-actions">
              {on ? (
                <button
                  type="button"
                  className="accounts-button"
                  disabled={working}
                  aria-label={`Revoke: ${toolTitle(row)}`}
                  onClick={() => props.onRevoke(row)}
                >
                  Revoke
                </button>
              ) : row.canAlwaysAllow ? (
                <button
                  type="button"
                  className="accounts-button"
                  disabled={working}
                  aria-label={`Always allow: ${toolTitle(row)}`}
                  onClick={() => props.onAllow(row)}
                >
                  Always allow
                </button>
              ) : (
                <span className="accounts-soon">Always asks</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ToolPermissionsView(props: ToolPermissionsViewProps) {
  const { rows, problem } = props;
  const { allowed, asking } = rows ? splitTools(rows) : { allowed: [], asking: [] };
  const lists = (
    <>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {!rows && !problem && <p className="empty">Loading…</p>}
      {rows && rows.length === 0 && <p className="empty">Nothing to set yet.</p>}
      {allowed.length > 0 && (
        <div className="settings-group">
          <h2 className="settings-group-title">Always allowed</h2>
          <Rows rows={allowed} props={props} />
        </div>
      )}
      {asking.length > 0 && (
        <div className="settings-group">
          <h2 className="settings-group-title">Asks each time</h2>
          <Rows rows={asking} props={props} />
        </div>
      )}
    </>
  );
  // Inside the Settings dialog the dialog supplies the title; on its own it is a centred page.
  if (props.embedded) return lists;
  return (
    <div className="settings-page">
      <section className="settings-sheet" aria-labelledby="settings-sheet-title">
        <header className="settings-head">
          <h1 id="settings-sheet-title" className="settings-title">
            Permissions
          </h1>
          <p className="settings-lede">
            Anything that sends or posts waits for your Go, unless you allow it here. Revoke puts it back to asking.
          </p>
        </header>
        {lists}
      </section>
    </div>
  );
}
