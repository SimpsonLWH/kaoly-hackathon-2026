import { useEffect, useState } from "react";
import { api } from "./api";
import { plainError } from "./request";
import { useSingleFlight } from "./single-flight";
import { Button } from "./ui";

// The Mac's "Continue in browser": it opens this site with ?connect=<request id> and shows a
// four-digit code. Whoever signs in here (Google, Apple or email) sees the same code and connects
// the Mac. The id is kept for the tab, so it survives the Google or Apple sign-in round trip.
const KEY = "split-connect";
const ID = /^[0-9a-f-]{36}$/;

/** Moves ?connect=<id> out of the address bar into the tab's storage. */
export function keepConnectRequest() {
  const id = new URLSearchParams(location.search).get("connect");
  if (!id || !ID.test(id)) return;
  try {
    sessionStorage.setItem(KEY, id);
  } catch {
    /* without storage, the id stays in the address bar below */
    return;
  }
  history.replaceState(null, "", location.pathname + location.hash);
}

export function connectRequested(): string | null {
  try {
    const id = sessionStorage.getItem(KEY);
    return id && ID.test(id) ? id : new URLSearchParams(location.search).get("connect");
  } catch {
    return new URLSearchParams(location.search).get("connect");
  }
}

function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

type State =
  | { name: "loading" }
  | { name: "ask"; device: string; code: string; byEmail: boolean }
  | { name: "connecting"; device: string; code: string; byEmail: boolean }
  | { name: "done"; text: string }
  | { name: "gone" };

/** Shown at the top of the signed-in site while a Mac waits to be connected. */
export function ConnectMac() {
  const [id] = useState(connectRequested);
  const [state, setState] = useState<State>(id ? { name: "loading" } : { name: "gone" });
  const flight = useSingleFlight();

  useEffect(() => {
    if (!id) return;
    api
      .macRequest(id)
      .then((r) => setState({ name: "ask", device: r.device, code: r.code, byEmail: r.byEmail === true }))
      .catch((e: unknown) => {
        forget();
        setState({ name: "done", text: plainError(e, "That Mac sign-in has expired. Start again on the Mac.") });
      });
  }, [id]);

  if (!id || state.name === "gone" || state.name === "loading") return null;

  function connect() {
    if (state.name !== "ask" || !id) return;
    const asked = state;
    // One request, however fast it's pressed: the run guard holds until it answers.
    void flight.run("connect", async () => {
      setState({ ...asked, name: "connecting" });
      try {
        const r = await api.connectMac(id);
        setState({ name: "done", text: `${r.device} is connected. You can go back to it now.` });
      } catch (e) {
        setState({ name: "done", text: plainError(e, "That didn't work. Start again on the Mac.") });
      }
      forget();
    });
  }

  return (
    <section className="connect-mac" aria-live="polite">
      {state.name === "done" ? (
        <>
          <p>{state.text}</p>
          <Button kind="secondary" onClick={() => setState({ name: "gone" })}>
            Done
          </Button>
        </>
      ) : (
        <>
          <p className="connect-title">Connect {state.device} to your account?</p>
          <p className="connect-detail">
            {state.byEmail ? (
              <>Connect only if you just signed in on that Mac with this email. It will run jobs for your account.</>
            ) : (
              <>
                Your Mac shows a code. Connect only if it's <strong className="connect-code">{state.code}</strong> and
                you just pressed Continue in browser on that Mac. It will run jobs for your account.
              </>
            )}
          </p>
          <div className="connect-actions">
            <Button kind="primary" onClick={connect} disabled={state.name === "connecting" || flight.busy !== null}>
              {state.name === "connecting" || flight.busy !== null ? "Connecting…" : "Connect this Mac"}
            </Button>
            <Button
              kind="secondary"
              disabled={state.name === "connecting" || flight.busy !== null}
              onClick={() => {
                forget();
                setState({ name: "done", text: "Not connected." });
              }}
            >
              Not me
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
