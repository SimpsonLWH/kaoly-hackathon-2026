import { useMutation, useQuery } from "./backend/react";
import { Component, type ReactNode, useState } from "react";
import { useAuthActions } from "./auth-actions";
import { api } from "./data/backend";
import { SlowLoad } from "./load-trouble";
import { plainError } from "./request";
import { AgentLogo } from "./ui";
import "./sign-in.css";

// Before the app: a signed-in person who hasn't accepted the current terms and privacy policy is asked to, in one step. When acceptance is off
// on the server, or the answer can't be read, nothing is shown and the app opens as usual. The same screen is the first step of setup.

export const TERMS_URL = "https://kaoly-brevane.vercel.app/terms";
export const PRIVACY_URL = "https://kaoly-brevane.vercel.app/privacy";

type Kind = "terms" | "privacy";

export function termsLead(pending: readonly Kind[], seenBefore: boolean): string {
  if (seenBefore) return "We've updated our terms and privacy policy. Please read and accept them to keep going.";
  if (pending.length === 1 && pending[0] === "privacy")
    return "Please read and accept our privacy policy to get started.";
  if (pending.length === 1) return "Please read and accept our terms to get started.";
  return "Please read and accept our terms and privacy policy to get started.";
}

export function TermsScreen(props: {
  pending: readonly Kind[];
  seenBefore: boolean;
  busy: boolean;
  problem: string | null;
  onAccept: () => void;
  onSignOut: () => void;
}) {
  return (
    <main className="sign-in">
      <section className="si-card" aria-labelledby="terms-title">
        <div className="si-logo">
          <AgentLogo size={28} />
          <span className="si-wordmark">Kaoly</span>
        </div>
        <h1 id="terms-title" className="si-title">
          {props.seenBefore ? "Our terms have changed" : "Before you start"}
        </h1>
        <p className="si-lead">{termsLead(props.pending, props.seenBefore)}</p>
        <p className="si-lead">
          {props.pending.includes("terms") && (
            <a href={TERMS_URL} target="_blank" rel="noreferrer">
              Terms
            </a>
          )}
          {props.pending.length > 1 && " · "}
          {props.pending.includes("privacy") && (
            <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
              Privacy policy
            </a>
          )}
        </p>
        {props.problem && (
          <p className="si-problem" role="alert">
            {props.problem}
          </p>
        )}
        <button type="button" className="si-button" disabled={props.busy} onClick={props.onAccept}>
          <span>{props.busy ? "One moment…" : "Accept and continue"}</span>
        </button>
        <button type="button" className="si-button" disabled={props.busy} onClick={props.onSignOut}>
          <span>Sign out</span>
        </button>
      </section>
    </main>
  );
}

// If the acceptance question itself can't be asked (a server without it), the app opens rather than stopping everyone.
class Open extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Check({ children }: { children: ReactNode }) {
  const mine = useQuery(api.consent.mine, {});
  const record = useMutation(api.consent.record);
  const { signOut } = useAuthActions();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (mine === undefined)
    return (
      <SlowLoad>
        <AgentLogo size={44} />
      </SlowLoad>
    );
  if (!mine.enabled || mine.pending.length === 0) return <>{children}</>;
  const pending = mine.pending;
  const accept = async () => {
    setBusy(true);
    setProblem(null);
    try {
      for (const kind of pending) await record({ kind, granted: true, version: mine.current[kind] });
    } catch (error) {
      setProblem(plainError(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <TermsScreen
      pending={pending}
      seenBefore={Boolean(mine.answers.terms || mine.answers.privacy)}
      busy={busy}
      problem={problem}
      onAccept={() => void accept()}
      onSignOut={() => void signOut()}
    />
  );
}

export function TermsGate({ children }: { children: ReactNode }) {
  return (
    <Open fallback={children}>
      <Check>{children}</Check>
    </Open>
  );
}
