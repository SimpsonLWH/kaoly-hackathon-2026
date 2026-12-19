import "./content.css";
import { DeckPage } from "./deck-page";
import { DocPage } from "./doc-page";
import { LogsPage } from "./inbox";
import { InboxPage } from "./inbox-page";
import { ItemsPage } from "./library";
import { RecordingPage } from "./recording-page";
import type { Route } from "./router";

// Picks the content screen for a route: /docs, /docs/<id>, /decks, /recordings, /notifications and /logs.

type ContentRoute = Extract<Route, { name: "content" }>;

export function ContentPage({ route }: { route: ContentRoute }) {
  const { id } = route;
  switch (route.section) {
    case "docs":
      return id ? <DocPage id={id} /> : <ItemsPage kind="doc" />;
    case "decks":
      return id ? <DeckPage id={id} /> : <ItemsPage kind="deck" />;
    case "recordings":
      return id ? <RecordingPage id={id} /> : <ItemsPage kind="recording" />;
    case "notifications":
      // The in-app notifications are the Inbox's own tab, live from Convex.
      return <InboxPage />;
    case "logs":
      return <LogsPage />;
  }
}
