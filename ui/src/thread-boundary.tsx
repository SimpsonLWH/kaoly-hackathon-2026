import { Component, type ReactNode } from "react";
import "./not-found.css";
import { go } from "./router";

// A thread that can't be opened (a mistyped address, or one that isn't yours) shows one plain line in the
// thread's place, the same for both so nothing says whether it exists; the sidebar and the rest of the app carry on.
// The live queries throw such errors while rendering, so only a boundary can catch them.

export class ThreadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // A case link from another visitor's session (or an old one) goes home instead of showing an error.
  componentDidCatch() {
    history.replaceState(null, "", "/home");
    go({ name: "home" });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="not-found">
        <p className="t-empty">This conversation isn't available.</p>
        <button type="button" className="text-action" onClick={() => go({ name: "home" })}>
          Back to your threads
        </button>
      </main>
    );
  }
}
