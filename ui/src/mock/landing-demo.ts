// The landing page's demo, for the hero window only: Ash's dashboard in the store, and the greeting's clock pinned to her
// morning, so the demo says "Good morning, Ash" whatever the visitor's time is. Mock data only; idempotent.

import { ApiError, NOT_YET, serveMockCalls } from "../api";
import { switchOffHere, switchOnHere } from "../features";
import { setGreetingClock } from "../model";
import { seedAsh } from "./seed";

// The landing's agent is Pip, the name Ash knows it by. Every other server call stays refused, as it is outside mock mode.
async function serveLanding(method: string, path: string): Promise<unknown> {
  if (method === "GET" && path.split("?")[0] === "/v1/assistant/agent") return { identity: { name: "Pip" } };
  throw new ApiError(0, NOT_YET);
}

let ready = false;

export function prepareLandingDemo(): void {
  if (ready) return;
  ready = true;
  seedAsh();
  serveMockCalls(serveLanding);
  // The thread asks for the agent's name only while agent-identity is on; the landing turns it on for its own page.
  switchOnHere("agent-identity");
  // Opening a demo thread would mark it read on the real server; the demo's threads are fixtures, so that stays off.
  switchOffHere("unread");
  setGreetingClock(() => new Date(2026, 10, 2, 7, 40));
}
