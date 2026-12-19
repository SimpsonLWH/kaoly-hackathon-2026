import { useState } from "react";
import type { Id } from "./backend/data-model";
import { useContactSharing, useSetContactSharing } from "./data/teams";
import { errorText, Group, Row, Switch } from "./settings-parts";

// Whether teammates can find the people you know (convex/teamContacts.ts). On by default, one switch per team, and it works both ways:
// the backend's note says so. Nothing shows while it loads or when it isn't switched on for this person.

export function ContactSharingGroup(props: { teamId: Id<"teams"> }) {
  const sharing = useContactSharing(props.teamId);
  const set = useSetContactSharing();
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!sharing) return null;
  return (
    <Group title="People you know" foot={problem ?? sharing.note}>
      <Row label="Let teammates find the people I know">
        <Switch
          label="Let teammates find the people I know"
          on={sharing.on}
          disabled={saving}
          onChange={async (on) => {
            setProblem(null);
            setSaving(true);
            try {
              await set(props.teamId, on);
            } catch (err) {
              setProblem(errorText(err));
            } finally {
              setSaving(false);
            }
          }}
        />
      </Row>
    </Group>
  );
}
