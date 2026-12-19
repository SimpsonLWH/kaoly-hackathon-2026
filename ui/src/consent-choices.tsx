import { type ChoiceKind, useConsentChoices } from "./data/consent";
import { Group, Row, Switch } from "./settings-parts";
import { PRIVACY_URL, TERMS_URL } from "./terms-gate";

// Privacy: your choices (docs/specs/consent-compliance.md sections 1 and 3; parity rows 23.2 to 23.5). Each is off until you turn it on, and
// each can be changed any time. Terms and privacy are accepted once; the only way to withdraw them is to delete the account.

const CHOICES: { kind: ChoiceKind; label: string; detail: string }[] = [
  {
    kind: "marketing_email",
    label: "News by email",
    detail: "Now and then, hear what's new in Pemblo. Emails about your account are sent either way.",
  },
  {
    kind: "cookies_analytics",
    label: "Count how Pemblo is used",
    detail:
      "Let Pemblo count which pages get used so it can be made better. Otherwise it only keeps what it needs to work.",
  },
  {
    kind: "ai_training",
    label: "Help improve Pemblo for everyone",
    detail: "Let your chats be used to make Pemblo better. Nothing is used this way unless you turn this on.",
  },
];

const day = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

export function ConsentChoices() {
  const { mine, problem, busy, set } = useConsentChoices();
  // Nothing shows while it loads, or while the server has it switched off.
  if (!mine?.enabled) return null;
  const accepted = mine.answers.terms?.granted && mine.answers.privacy?.granted;
  const since = Math.max(mine.answers.terms?.at ?? 0, mine.answers.privacy?.at ?? 0);
  return (
    <>
      <Group
        title="Your choices"
        foot="You can change any of these whenever you like. Turning off the count doesn't remove what was counted before; that goes by itself after 90 days."
      >
        {CHOICES.map(({ kind, label, detail }) => (
          <Row key={kind} rowId={`consent-${kind}`} label={label} detail={detail}>
            <Switch
              label={label}
              on={mine.answers[kind]?.granted === true}
              disabled={busy !== null}
              onChange={(on) => void set(kind, on)}
            />
          </Row>
        ))}
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
      </Group>
      <Group title="Terms and privacy" foot="To take back your agreement to these, delete your account.">
        <Row
          label={accepted ? "You've agreed to them" : "Not agreed yet"}
          detail={accepted ? `On ${day(since)}.` : undefined}
        >
          <a className="button button-text" href={TERMS_URL} target="_blank" rel="noreferrer">
            Terms
          </a>
          <a className="button button-text" href={PRIVACY_URL} target="_blank" rel="noreferrer">
            Privacy policy
          </a>
        </Row>
      </Group>
    </>
  );
}
