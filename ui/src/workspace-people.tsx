import { useState } from "react";
import { directoryCalls, useWorkspacePeople } from "./data/org-directory";
import { plainError } from "./request";
import { Button } from "./ui";

// For org admins: the people in the company's Google Workspace, read once with the admin's own permission and read-only, marked by who is already
// on Pemblo. People not on Pemblo yet join by signing in at the company's address; nothing is sent or changed in Google.

export function WorkspacePeople({ calls = directoryCalls }: { calls?: typeof directoryCalls }) {
  const found = useWorkspacePeople(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const begin = async () => {
    setBusy(true);
    setProblem(null);
    try {
      window.location.assign(await calls.start());
    } catch (err) {
      setProblem(plainError(err));
      setBusy(false);
    }
  };
  const people = found?.people ?? [];
  const missing = people.filter((p) => !p.inOrg);
  return (
    <section className="team-org-start" aria-label="People in your Google Workspace">
      <p>
        See who at your company is not on Pemblo yet. Pemblo asks Google for permission to read your Workspace's list of
        people, once, and never changes anything.
      </p>
      <Button kind="secondary" disabled={busy} onClick={() => void begin()}>
        {found?.syncedAt ? "Read the list again" : "Read my Workspace's people"}
      </Button>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {found?.syncedAt ? (
        <>
          <p>{`${people.length} people, ${missing.length} not on Pemblo yet.`}</p>
          <ul>
            {people.map((p) => (
              <li key={p.email}>
                {p.name ? `${p.name} (${p.email})` : p.email}
                {p.inOrg ? "" : " – not on Pemblo yet"}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
