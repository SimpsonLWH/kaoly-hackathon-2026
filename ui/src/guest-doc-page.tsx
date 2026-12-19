import { useState } from "react";
import { askGuest, GUEST_UNAVAILABLE, secretFromHash } from "./guest-doc-model";
import { Button } from "./ui";
import "./guest-doc.css";

// The page a guest opens from a shared link: no sign-in, one document, questions answered from that document only. Nothing is kept.

export function GuestDocPage({
  secret = secretFromHash(location.hash),
  ask = askGuest,
}: {
  secret?: string | null;
  ask?: typeof askGuest;
}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy || !secret) return;
    setBusy(true);
    setAnswer(null);
    const r = await ask(secret, q);
    setAnswer(r.ok ? r.text : r.message);
    setBusy(false);
  }

  return (
    <main className="guest-doc">
      <h1 className="guest-doc-title">Ask about this document</h1>
      {secret ? (
        <>
          <p className="guest-doc-note">
            Answers come from the one document that was shared with you, and nothing else.
          </p>
          <form className="email-form" onSubmit={submit} aria-label="Ask about this document">
            <input
              className="guest-doc-field"
              aria-label="Your question"
              placeholder="Your question"
              maxLength={500}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <Button kind="glass" type="submit" disabled={busy || !question.trim()}>
              {busy ? "Asking…" : "Ask"}
            </Button>
          </form>
          {answer && (
            <p className="guest-doc-answer" role="status">
              {answer}
            </p>
          )}
        </>
      ) : (
        <p className="guest-doc-note" role="alert">
          {GUEST_UNAVAILABLE}
        </p>
      )}
    </main>
  );
}
