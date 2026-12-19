import { Component, type ReactNode } from "react";
import "./not-found.css";

// A page's code is fetched when it is first opened. If the connection is down at that moment the fetch fails while the
// page draws, and without a catch React drops the whole app and leaves a blank screen that stays blank after the
// connection is back. This keeps the rail and the rest of the app and says so in a line. React remembers a failed page
// fetch for the life of the tab, so Try again reloads the page rather than drawing it again.

export class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="not-found" role="alert">
        <p className="t-empty">This page didn't load. Check your connection, then try again.</p>
        <button type="button" className="text-action" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    );
  }
}
