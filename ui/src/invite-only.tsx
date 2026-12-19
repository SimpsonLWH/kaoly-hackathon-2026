import { Component, type ReactNode, useEffect } from "react";
import { useAuthActions } from "./auth-actions";
import { inviteOnlyLine, isInviteOnly, isSessionGone } from "./invite-only-model";
import { useStore } from "./store";
import { AgentLogo } from "./ui";
import "./sign-in.css";

// Pemblo can be invite-only: an email that isn't on the list is refused. A signed-in call then fails with the fixed code
// "InviteOnly", and a sign-in for an unlisted email just doesn't come back signed in. Either way the person is told plainly
// what to do, and can sign out.

export function InviteOnlyScreen({ email, onSignOut }: { email?: string | null; onSignOut: () => void }) {
  return (
    <main className="sign-in">
      <section className="si-card" aria-labelledby="invite-title" role="alert">
        <div className="si-logo">
          <AgentLogo size={28} />
          <span className="si-wordmark">Pemblo</span>
        </div>
        <h1 id="invite-title" className="si-title">
          You're not on the list yet
        </h1>
        <p className="si-lead">{inviteOnlyLine(email)}</p>
        <button type="button" className="si-button" onClick={onSignOut}>
          <span>Sign out</span>
        </button>
      </section>
    </main>
  );
}

// The session ended somewhere else (signed out on another tab, account removed) but this browser still holds its token, so the app
// loads and its first call is refused. Drop the stale token and say so, instead of leaving a blank page.
export function SessionEndedScreen({ onSignOut }: { onSignOut: () => unknown }) {
  useEffect(() => {
    // The session is already gone on the server, so a failed sign-out call changes nothing the person can act on.
    void Promise.resolve(onSignOut()).catch(() => undefined);
  }, [onSignOut]);
  return (
    <main className="sign-in">
      <section className="si-card" aria-labelledby="ended-title" role="alert">
        <div className="si-logo">
          <AgentLogo size={28} />
          <span className="si-wordmark">Pemblo</span>
        </div>
        <h1 id="ended-title" className="si-title">
          Please sign in again
        </h1>
        <p className="si-lead">Your session ended. Sign in to carry on.</p>
        <button type="button" className="si-button" onClick={() => location.reload()}>
          <span>Sign in</span>
        </button>
      </section>
    </main>
  );
}

// Catches the refusal wherever a signed-in query throws it, and shows the screen instead of the app. Any other error goes on up.
export class Catch extends Component<
  { children: ReactNode; email: string | null; onSignOut: () => unknown; onEndSession?: () => unknown },
  { refused: boolean; ended: boolean; error: unknown }
> {
  state = { refused: false, ended: false, error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { refused: isInviteOnly(error), ended: isSessionGone(error), error };
  }

  render() {
    if (this.state.refused)
      return <InviteOnlyScreen email={this.props.email} onSignOut={() => void this.props.onSignOut()} />;
    if (this.state.ended) return <SessionEndedScreen onSignOut={this.props.onEndSession ?? this.props.onSignOut} />;
    // Not ours: let it reach whatever handles it.
    if (this.state.error !== null) throw this.state.error;
    return this.props.children;
  }
}

export function InviteOnlyGate({ children }: { children: ReactNode }) {
  const { signOut, endSession } = useAuthActions();
  // The email, when the app already knew it before the refusal.
  const email = useStore((s) => s.dashboard?.myEmail ?? null);
  return (
    <Catch email={email} onSignOut={signOut} onEndSession={endSession}>
      {children}
    </Catch>
  );
}
