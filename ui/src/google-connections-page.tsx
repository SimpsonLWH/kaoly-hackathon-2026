import type { ConnectionCalls } from "./data/connections";
import { GoogleConnections } from "./google-connections";
// The Settings card styles: the rest of Settings, which loads them, is hidden.
import "./settings-modal.css";

// Settings → Connected accounts on its own, while the rest of Settings is hidden (features.ts): the same centred
// card as a Settings page, holding only Gmail and Calendar, so nothing here reaches the old server.

export function GoogleConnectionsPage({ calls }: { calls?: ConnectionCalls }) {
  return (
    <div className="settings-page">
      <section className="settings-sheet" aria-labelledby="settings-sheet-title">
        <header className="settings-head">
          <h1 id="settings-sheet-title" className="settings-title">
            Connected accounts
          </h1>
          <p className="settings-lede">Choose what Pemblo can use from each Google account.</p>
        </header>
        <GoogleConnections calls={calls} />
      </section>
    </div>
  );
}
