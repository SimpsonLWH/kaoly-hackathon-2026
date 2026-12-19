// The mock-ups' shell: the shared first-landing shell (onboarding/first-shell.tsx), with the sample threads from mock/data.ts
// for the Threads column. The mock-ups call ThreadsColumn as before; only the rows come from here.
import type { ComponentProps } from "react";
import { ThreadsColumn as SharedThreadsColumn } from "../onboarding/first-shell";
import { THREADS } from "./data";

export { AgentMessage, AppFrame, agentStyle, Brand, Chip, ThreadView } from "../onboarding/first-shell";

export function ThreadsColumn(props: Omit<ComponentProps<typeof SharedThreadsColumn>, "rows">) {
  return <SharedThreadsColumn {...props} rows={THREADS} />;
}
