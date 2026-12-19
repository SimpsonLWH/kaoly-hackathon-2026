import type { ReactNode } from "react";
import { App } from "./App";

// What the page first draws. There is no sign-in and no server to reach, so the app itself draws at once.

export function startScreen(): ReactNode {
  return <App />;
}
