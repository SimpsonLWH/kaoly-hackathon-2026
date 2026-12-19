import { api } from "../backend/api";
import { ConvexReactClient } from "../backend/react";
import type { FunctionReference } from "../backend/server";
import { reportProblem } from "../problem-line";
import { type Calls, createActions, type Mutate } from "./actions";
import { createPending } from "./pending";

// Where the screens' writes go. There is no server: each write is answered from the fixtures
// (src/backend/mock-data.ts) and moves what is in memory, so the screen that sent it carries on.

export { api };

// Each named call's function. `satisfies` checks every name in Calls has one.
const FUNCTIONS = {
  "threads.create": api.threads.create,
  "threads.rename": api.threads.rename,
  "threads.setArchived": api.threads.setArchived,
  "threads.setPinned": api.threads.setPinned,
  "threads.markRead": api.threads.markRead,
  "threads.markUnread": api.threads.markUnread,
  "threads.setApprovalMode": api.threads.setApprovalMode,
  "messages.send": api.messages.send,
  "followUps.add": api.followUps.add,
  "followUps.remove": api.followUps.remove,
  "followUps.sendNow": api.followUps.sendNow,
  "messages.startThread": api.messages.startThread,
  "runs.cancel": api.runs.cancel,
  "approvals.decide": api.approvals.decide,
  "approvals.decideMany": api.approvals.decideMany,
  "threads.remove": api.threads.remove,
  "toolModes.setToolMode": api.toolModes.setToolMode,
  "userInputs.answer": api.userInputs.answer,
  "browserPrompts.answerSignIn": api.browserPrompts.answerSignIn,
  "browserPrompts.answerCode": api.browserPrompts.answerCode,
  "browserPrompts.answerUseSaved": api.browserPrompts.answerUseSaved,
  "browserPrompts.cancel": api.browserPrompts.cancel,
} satisfies Record<keyof Calls, FunctionReference<"mutation">>;

const client = new ConvexReactClient();

/** There is no deployment to address. The code that built a file URL from it falls back to its own
 * "not available" path, which is what every such screen already does when the address is missing. */
export const CONVEX_URL: string | undefined = undefined;

/** The one stand-in client. Kept as a function because that is how the screens ask for it. */
export function convexClient(): ConvexReactClient {
  return client;
}

/** The mock-ups hand in their own client. Here every client is the same one, so this changes nothing. */
export function serveMockConvex(_mock: ConvexReactClient): void {}

const mutate: Mutate = (name, args) =>
  client.mutation(FUNCTIONS[name] as FunctionReference<"mutation">, args as Record<string, unknown>);

export const pending = createPending();

export const actions = createActions({
  mutate,
  pending,
  onProblem: reportProblem,
  enterCard: (promptId, details) => client.action(api.browserCard.enter, { promptId, ...details }),
});
