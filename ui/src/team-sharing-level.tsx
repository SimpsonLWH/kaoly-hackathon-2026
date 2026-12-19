import { useRef, useState } from "react";
import type { Id } from "./backend/data-model";
import { type SharingLevel, useSharingActions, useSharingSettings, useSharingSuggestions } from "./data/teams";
import { errorText, Group, Row } from "./settings-parts";
import { Button, Segmented } from "./ui";

// How much your AI employee tells teammates' AI employees without asking, and the suggestions about what to share (convex/sharing.ts,
// convex/sharingRecommendations.ts). The team has one setting, changed by people who manage it; each person may be stricter for themselves,
// never looser. Nothing shows while it loads or when it isn't switched on for this person.

const ORDER: SharingLevel[] = ["open", "normal", "ask_first"];
const LABEL: Record<SharingLevel, string> = { open: "Open", normal: "Normal", ask_first: "Ask first" };
const DETAIL: Record<SharingLevel, string> = {
  open: "Work information is shared without asking.",
  normal: "Ordinary Work information is shared without asking.",
  ask_first: "Your AI employee asks you before it shares anything.",
};
const FOOT = "Personal things and anything you've kept private are never shared, whatever you pick.";
const FOLLOW = "team" as const;

export function SharingLevelGroup(props: { teamId: Id<"teams">; canManage: boolean }) {
  const settings = useSharingSettings(props.teamId);
  const actions = useSharingActions();
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!settings) return null;
  const run = async (change: () => Promise<unknown>) => {
    setProblem(null);
    setSaving(true);
    try {
      await change();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setSaving(false);
    }
  };
  // Yours can match the team's or be stricter: a looser level is not offered.
  const floor = ORDER.indexOf(settings.teamLevel);
  const mine = ORDER.filter((_, i) => i >= floor);
  // A saved level that is no stricter than the team's (the team tightened later) counts as following the team.
  const myLevel = settings.myLevel && ORDER.indexOf(settings.myLevel) > floor ? settings.myLevel : null;
  const mineValue = myLevel ?? FOLLOW;
  return (
    <Group title="What your AI employee shares" foot={problem ?? FOOT}>
      <Row label="Team setting" detail={DETAIL[settings.teamLevel]} stacked>
        {props.canManage ? (
          <Segmented
            id={`sharing-team-${props.teamId}`}
            label="Team setting"
            value={settings.teamLevel}
            disabled={saving}
            options={ORDER.map((l) => ({ value: l, label: LABEL[l] }))}
            onChange={(l) => !saving && void run(() => actions.setTeam(props.teamId, l))}
          />
        ) : (
          <span className="row-detail">{LABEL[settings.teamLevel]}</span>
        )}
      </Row>
      <Row label="Your setting" detail={myLevel ? DETAIL[myLevel] : "You follow the team's setting."} stacked>
        <Segmented
          id={`sharing-mine-${props.teamId}`}
          label="Your setting"
          value={mineValue}
          disabled={saving}
          options={[
            { value: FOLLOW, label: "Same as team" },
            ...mine.filter((l) => l !== settings.teamLevel).map((l) => ({ value: l, label: LABEL[l] })),
          ]}
          onChange={(v) => !saving && void run(() => actions.setMine(props.teamId, v === FOLLOW ? null : v))}
        />
      </Row>
    </Group>
  );
}

// What AI employee thinks might be worth sharing or asking. Saying "Got it" only hides the line; sharing or asking still goes through its own
// card with your yes.
export function SharingSuggestionsGroup() {
  const { list, dismiss } = useSharingSuggestions();
  const [problem, setProblem] = useState<string | null>(null);
  // Ids being dismissed, so a second tap on the same line does nothing while the first is in flight.
  const busy = useRef(new Set<string>());
  if (!list || list.length === 0) return null;
  return (
    <Group title="Suggestions" foot={problem ?? "Nothing is shared or asked until you say yes."}>
      {list.map((s) => (
        <Row key={s.id} label={s.text} stacked>
          <Button
            kind="text"
            onClick={async () => {
              if (busy.current.has(s.id)) return;
              busy.current.add(s.id);
              setProblem(null);
              try {
                await dismiss(s.id);
              } catch (err) {
                setProblem(errorText(err));
              } finally {
                busy.current.delete(s.id);
              }
            }}
          >
            Got it
          </Button>
        </Row>
      ))}
    </Group>
  );
}
