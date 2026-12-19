import { useState } from "react";
import { useAuthActions } from "./auth-actions";
import { useDeleteAccount } from "./data/account-deletion";
import { askConfirm } from "./dialogs";
import { Group, Row } from "./settings-parts";
import { Button } from "./ui";

// Delete account: what goes, that it cannot be undone, and one typed confirmation (docs/specs/account-data.md section 1; parity rows
// 10.8, 16.25). Nothing happens until the owner types their email AND says yes in the last dialog; the server checks the email again.

export function AccountDeletePage() {
  const remove = useDeleteAccount();
  const { signOut } = useAuthActions();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || email.trim() === "") return;
    const ok = await askConfirm({
      title: "Delete your account?",
      body: "This can't be undone. Everything your AI employee holds about you is erased.",
      confirmLabel: "Delete my account",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    setProblem(null);
    const wrong = await remove(email.trim());
    setBusy(false);
    if (wrong) return setProblem(wrong);
    setGone(true);
    try {
      await signOut();
    } catch {
      // The account is already shut; there is nothing left to sign out of.
    }
  }

  if (gone) {
    return (
      <Group title="Your account is being deleted">
        <p className="empty">You're signed out. Erasing everything can take a few minutes.</p>
      </Group>
    );
  }

  return (
    <form onSubmit={submit} aria-label="Delete your account">
      <Group
        title="What goes"
        foot="Mail already sent and events already made stay where they are. Deleting can't be undone."
      >
        <p className="row-detail">
          Your chats, memory, routines, files and saved logins are erased, and your connected accounts are disconnected.
        </p>
      </Group>
      <Group title="Confirm">
        <Row label="Type your email" detail="The email on this account." stacked>
          <input
            className="settings-text"
            aria-label="Your email"
            type="email"
            autoComplete="off"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Row>
        <Row label="Delete my account">
          <Button kind="secondary" type="submit" disabled={busy || email.trim() === ""}>
            {busy ? "Deleting…" : "Delete my account"}
          </Button>
        </Row>
      </Group>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </form>
  );
}
