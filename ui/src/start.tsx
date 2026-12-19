import type { ReactNode } from "react";
import { App } from "./App";

// What the page first draws. There is no sign-in and no server to reach, so the app itself draws at once.
// No attachment uploader: this deployment has no file store, so the upload button stays hidden (feature "attachments" off).

export function startScreen(): ReactNode {
  return <App />;
}
