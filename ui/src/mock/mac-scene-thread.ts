// The Mac scene's thread: Ash asking Pip for the genetics practical rubric, as the app's real thread view (Job) shows it. Only
// the thread's reads are replaced, through ThreadDataProvider, and the scene passes in the messages for how far it has got.
// Mock data only: the actions send nothing.

import type { ThreadDataSource } from "../data/thread-source";
import type { Message, Session } from "../types";
import { ASH_THREAD_DATA } from "./thread-data";

export function macThreadSource(messages: Message[]): ThreadDataSource {
  const session = {
    id: "t-hana",
    startedBy: "ash",
    text: "Hana's rubric",
    members: ["ash", "pip"],
    names: { ash: "Ash", pip: "Pip" },
    me: "ash",
    status: "done",
    messages,
  } as unknown as Session;
  const state = { session, runId: null, locked: false, loadOlder: null };
  return {
    ...ASH_THREAD_DATA,
    useThreadSession: () => state,
    useThreadApprovals: () => [],
  };
}
