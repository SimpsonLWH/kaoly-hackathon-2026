import { useState } from "react";
import { useAuthActions } from "./auth-actions";
import { useAccountClear } from "./data/account-clear";
import { askConfirm } from "./dialogs";
import { Group, Row } from "./settings-parts";
import { Button } from "./ui";

// Privacy: clear my data (docs/specs/account-data.md section 6; parity C:users "clear my data"). Erases what Pemblo holds about you and keeps
// the account. Nothing happens until the owner types their email AND says yes in the last dialog; the server checks the email again.

const day = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

export function ClearData() {
  const { status, clear, rebuild } = useAccountClear();
  const { signOut } = useAuthActions();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [rebuilt, setRebuilt] = useState(false);

  async function submit() {
    if (busy || email.trim() === "") return;
    const ok = await askConfirm({
      title: "Clear your data?",
      body: "This can't be undone. Your chats, memory, routines and files are erased. Your account and connected accounts stay.",
      confirmLabel: "Clear my data",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    setProblem(null);
    const wrong = await clear(email.trim());
    setBusy(false);
    if (wrong) return setProblem(wrong);
    setStarted(true);
    try {
      await signOut();
    } catch {
      // The account is already shut; there is nothing left to sign out of.
    }
  }

  async function startAgain() {
    setBusy(true);
    setProblem(null);
    const wrong = await rebuild();
    setBusy(false);
    if (wrong) return setProblem(wrong);
    setRebuilt(true);
  }

  if (started) {
    return (
      <Group title="Clearing your data">
        <p className="empty">You're signed out while Pemblo clears your data. Sign in again in a few minutes.</p>
      </Group>
    );
  }

  return (
    <>
      {status?.state === "done" && (
        <Group title="Your data was cleared">
          <Row
            label={`Cleared on ${day(status.finishedAt)}`}
            detail={
              rebuilt
                ? "Pemblo is learning about you again."
                : "Pemblo starts fresh. It learns about you again only when you ask."
            }
          >
            {!rebuilt && (
              <Button kind="text" onClick={() => void startAgain()} disabled={busy}>
                {busy ? "Starting…" : "Learn about me again"}
              </Button>
            )}
          </Row>
        </Group>
      )}
      {status?.state === "stuck" && (
        <Group title="Clearing your data">
          <p className="empty">Your last clear hasn't finished yet. It can take a few minutes.</p>
        </Group>
      )}
      <Group
        title="Clear my data"
        foot="Mail already sent and events already made stay where they are. Clearing can't be undone."
      >
        <Row
          label="What goes"
          detail="Your chats, memory, routines, files and saved logins are erased, and Pemblo starts fresh."
        >
          {null}
        </Row>
        <Row
          label="What stays"
          detail="Your account, your connected accounts, your phone number, your plan and billing records, what you agreed to, and your settings for features."
        >
          {null}
        </Row>
        <Row label="Type your email" detail="The email on this account." stacked>
          <input
            className="settings-text"
            aria-label="Your email for clearing"
            type="email"
            autoComplete="off"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit();
            }}
          />
        </Row>
        <Row label="Clear my data" rowId="clear-data-go">
          <Button kind="secondary" onClick={() => void submit()} disabled={busy || email.trim() === ""}>
            {busy ? "Clearing…" : "Clear my data"}
          </Button>
        </Row>
      </Group>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
