import type { ReactNode } from "react";
import { App } from "./App";
import { AttachmentUploads } from "./data/attachments";

// What the page first draws. There is no sign-in and no server to reach, so the app itself draws at once.

export function startScreen(): ReactNode {
  return (
    <>
      <AttachmentUploads />
      <App />
    </>
  );
}
