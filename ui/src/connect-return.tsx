import { useEffect, useRef, useState } from "react";
import { hasConsentReturn, takeConsentReturn } from "./consent-return";
import { type ConnectionCalls, connectionCalls } from "./data/connections";
import { directoryCalls } from "./data/org-directory";
import { reportGoogleBlocked } from "./data/orgs";
import { consentProblem, finishedLine, SIGN_IN_TO_FINISH } from "./google-connections-model";
import { plainError } from "./request";

// Finishes a Gmail or Calendar consent once, as the signed-in person, and says how it went in one plain line.
// Shown on its own above the app, so it works whichever pages are switched on. Signed out, the answer waits
// (consent-return.ts keeps it for the tab) and it says to sign in; once signed in, it finishes.

export function ConnectReturn({
  signedIn,
  calls = connectionCalls,
  directory = directoryCalls,
  onBlocked = reportGoogleBlocked,
}: {
  signedIn: boolean;
  calls?: ConnectionCalls;
  directory?: typeof directoryCalls;
  /** Tells the company its admin blocked this person; gives back the admin's name. */
  onBlocked?: () => Promise<string | null>;
}) {
  const [line, setLine] = useState<{ text: string; problem: boolean } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    if (!signedIn) {
      if (hasConsentReturn()) setLine({ text: SIGN_IN_TO_FINISH, problem: false });
      return;
    }
    const back = takeConsentReturn();
    if (!back) return;
    started.current = true;
    if ("error" in back) {
      setLine({ text: consentProblem(back.error), problem: true });
      if (back.error === "admin_policy_enforced")
        void onBlocked().then((admin) => {
          if (admin) setLine({ text: `${consentProblem(back.error)} Ask ${admin}.`, problem: true });
        });
      return;
    }
    if (back.purpose === "directory") {
      setLine({ text: "Reading your Workspace's people…", problem: false });
      directory.finish(back.state, back.code).then(
        (done) =>
          setLine({
            text: `Read ${done.count} people from your Google Workspace${done.truncated ? " (the first ones; the list is long)" : ""}.`,
            problem: false,
          }),
        (err: unknown) => setLine({ text: plainError(err), problem: true }),
      );
      return;
    }
    setLine({ text: "Connecting your account…", problem: false });
    calls.finish(back.state, back.code).then(
      (done) => setLine({ text: finishedLine(done), problem: !done.granted || !done.sameAccount }),
      (err: unknown) => setLine({ text: plainError(err), problem: true }),
    );
  }, [signedIn, calls, directory, onBlocked]);

  if (!line) return null;
  return (
    <p className={line.problem ? "problem connect-return" : "connect-return"} role={line.problem ? "alert" : "status"}>
      {line.text}
    </p>
  );
}
