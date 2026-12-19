import { useState } from "react";
import { actions } from "./data/backend";
import { useToolModes } from "./data/tool-modes";
import { askConfirm } from "./dialogs";
import { DEFAULT_AGENT_KEY, type ToolRow, toolTitle } from "./tool-modes-model";
import { ToolPermissionsView } from "./tool-permissions-view";

/** The Permissions page, live: allow an action to run without asking (after a confirm), or revoke that. */
export function ToolPermissionsPage({ embedded }: { embedded?: boolean } = {}) {
  const rows = useToolModes();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());

  const set = async (row: ToolRow, mode: "auto" | "always_allow") => {
    setBusy((b) => new Set(b).add(row.tool));
    try {
      // A failure shows on the app's one problem line (data/actions.ts); the list redraws itself when a mode changes.
      await actions.setToolMode(DEFAULT_AGENT_KEY, row.tool, mode);
    } finally {
      setBusy((b) => {
        const next = new Set(b);
        next.delete(row.tool);
        return next;
      });
    }
  };

  return (
    <ToolPermissionsView
      rows={rows}
      busy={busy}
      embedded={embedded}
      onRevoke={(row) => void set(row, "auto")}
      onAllow={async (row) => {
        const ok = await askConfirm({
          title: `Always allow: ${toolTitle(row)}?`,
          body: "Your AI employee will do this without asking you first. You can revoke it here at any time.",
          confirmLabel: "Always allow",
        });
        if (ok) void set(row, "always_allow");
      }}
    />
  );
}
