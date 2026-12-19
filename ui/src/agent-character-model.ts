import type { CastCharacter } from "./agent-accent";
import type { AgentIdentity } from "./types";

// The names the server gives a new agent before anyone names it (agent.ts DEFAULT_NAMES). Picking a
// character only suggests its name when the agent still has one of these.
export const SERVER_DEFAULT_NAMES = ["Juno", "Remy", "Nova", "Sage", "Milo", "Iris", "Kit", "Ada", "Otto"];

// The patch for picking a character: the character always; the suggested name only if the agent
// hasn't been named yet; the character's default personality only if the person is still on the
// default (direct) and hasn't chosen Custom.
export function characterPatch(identity: AgentIdentity, cast: CastCharacter): Partial<AgentIdentity> {
  const patch: Partial<AgentIdentity> = { character: cast.id };
  if (SERVER_DEFAULT_NAMES.includes(identity.name)) patch.name = cast.defaultName;
  if (identity.personality === "direct" && cast.preset !== "direct") patch.personality = cast.preset;
  return patch;
}
