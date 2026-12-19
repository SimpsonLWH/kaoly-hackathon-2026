import "./content.css";
import { DeckPage } from "./deck-page";
import { DocPage } from "./doc-page";
import { LogsPage } from "./inbox";
import { InboxPage } from "./inbox-page";
import { ItemsPage, Library } from "./library";
import { PeoplePage, PersonPage } from "./people";
import { RecordingPage } from "./recording-page";
import type { Route } from "./router";

// Picks the content screen for a route: /library, /library/<collection>, /docs, /docs/<id>, /decks, /recordings, /people,
// /notifications and /logs.

type ContentRoute = Extract<Route, { name: "content" }>;

export function ContentPage({ route }: { route: ContentRoute }) {
  const { id } = route;
  switch (route.section) {
    case "library":
      return <Library collectionId={id} />;
    case "docs":
      return id ? <DocPage id={id} /> : <ItemsPage kind="doc" />;
    case "decks":
      return id ? <DeckPage id={id} /> : <ItemsPage kind="deck" />;
    case "recordings":
      return id ? <RecordingPage id={id} /> : <ItemsPage kind="recording" />;
    case "people":
      return id ? <PersonPage slug={id} /> : <PeoplePage />;
    case "notifications":
      // The in-app notifications are the Inbox's own tab, live from Convex.
      return <InboxPage />;
    case "logs":
      return <LogsPage />;
  }
}
