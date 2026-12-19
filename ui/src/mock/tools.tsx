import { useState } from "react";
import { askConfirm, DialogHost } from "../dialogs";
import type { ToolRow } from "../tool-modes-model";
import { toolTitle } from "../tool-modes-model";
import { ToolPermissionsView } from "../tool-permissions-view";
import { AppFrame } from "./shell";

// The Permissions page in the live app's frame, over sample actions. Nothing is changed anywhere. ?mock=tools is the page;
// &empty=1 is nothing to set.

const row = (tool: string, title: string, mode: ToolRow["mode"], canAlwaysAllow = true): ToolRow => ({
  tool,
  title,
  mode,
  canAlwaysAllow,
});

const SAMPLE: ToolRow[] = [
  row("reply", "reply to an email", "always_allow"),
  row("self", "send an email to yourself", "always_allow"),
  row("send", "send an email", "auto"),
  row("event", "create a calendar event", "auto"),
  row("invite", "send a calendar invite", "auto"),
  row("edit", "change a calendar event", "ask"),
  row("text", "send a text message", "auto"),
  row("doc", "update a shared document", "auto"),
  row("setting", "change a setting", "auto", false),
];

export function ToolsMock({ params }: { params: URLSearchParams }) {
  const [rows, setRows] = useState<ToolRow[]>(params.get("empty") === "1" ? [] : SAMPLE);
  const set = (tool: string, mode: ToolRow["mode"]) =>
    setRows((cur) => cur.map((r) => (r.tool === tool ? { ...r, mode } : r)));
  return (
    <AppFrame>
      <DialogHost />
      <div className="page-frame">
        <ToolPermissionsView
          rows={rows}
          busy={new Set()}
          onAllow={async (r) => {
            const ok = await askConfirm({
              title: `Always allow: ${toolTitle(r)}?`,
              body: "Your AI employee will do this without asking you first. You can revoke it here at any time.",
              confirmLabel: "Always allow",
            });
            if (ok) set(r.tool, "always_allow");
          }}
          onRevoke={(r) => set(r.tool, "auto")}
        />
      </div>
    </AppFrame>
  );
}
