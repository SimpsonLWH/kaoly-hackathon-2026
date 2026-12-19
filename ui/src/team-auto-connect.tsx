import { useState } from "react";
import type { Id } from "./backend/data-model";
import { useTeamLinkActions } from "./data/teams";
import { askConfirm, toast } from "./dialogs";
import { Problem } from "./powers-parts";
import { errorText, Row, Switch } from "./settings-parts";
import { Button } from "./ui";

// Two rows on the team's permissions card: whether a teammate who joins is linked with everyone else's AI employee, and a button
// that links everyone already on the team. Both are for people who manage access.

export function AutoConnectRows(props: { teamId: Id<"teams">; on: boolean }) {
  const actions = useTeamLinkActions();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (go: () => Promise<unknown>): Promise<boolean> => {
    setProblem(null);
    setBusy(true);
    try {
      await go();
      return true;
    } catch (err) {
      setProblem(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Row
        label="Auto-connect team members"
        detail="When a teammate joins, link their AI employee with everyone else's so they can ask each other for work."
      >
        <Switch
          label="Auto-connect team members"
          on={props.on}
          disabled={busy}
          onChange={(on) => void run(() => actions.setAutoConnect(props.teamId, on))}
        />
      </Row>
      <Row label="Connect everyone now" detail="Link every teammate's AI employee with each other.">
        <Button
          kind="secondary"
          disabled={busy}
          onClick={async () => {
            const ok = await askConfirm({
              title: "Connect all?",
              body: "Everyone on the team will be linked with each other's AI employee, so they can ask each other for work. People who have said no stay unlinked.",
              confirmLabel: "Connect all",
            });
            if (!ok) return;
            if (await run(() => actions.connectAll(props.teamId))) toast("Connecting your teammates' AI employees.");
          }}
        >
          Connect all
        </Button>
      </Row>
      <Problem text={problem} />
    </>
  );
}
