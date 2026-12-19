import { useMutation, useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import { useCallback } from "react";
import { CAST } from "../agent-accent";
import { AGENT_NAME } from "../thread-panel-model";
import type { AgentIdentity } from "../types";
import { settingChanged } from "./analytics";
import { api } from "./backend";

// What Your AI employee shows beyond its names (convex/yourPemble.ts): the character you picked, the address it writes from, and your own
// addresses. A change to the character or the name is saved here; the page and every face redraw when the stored values change.

export interface YourPemble {
  character: AgentIdentity["character"];
  pembleAddress: string | null;
  ownAddresses: string[];
  /** When this AI employee was set up, in ms. Missing until the backend sends it. */
  createdAt?: number;
}

export function useYourPemble() {
  const mine = useQuery(api.yourPemble.get, {}) as YourPemble | undefined;
  const setCharacter = useMutation(api.yourPemble.setCharacter);
  const setName = useMutation(api.assistantNames.setAgentName);
  /** Saves what the picker changed (a character and/or a name) and answers with the identity it leaves. Throws the backend's refusal. */
  const save = useCallback(
    async (identity: AgentIdentity, patch: Partial<AgentIdentity>): Promise<AgentIdentity> => {
      // Picking a character suggests that character's own name; a name you gave is only changed when you typed a new one here.
      const suggested = CAST.some((c) => c.id === patch.character && c.defaultName === patch.name);
      const name = suggested && identity.name !== AGENT_NAME ? undefined : patch.name;
      if (patch.character) await setCharacter({ character: patch.character });
      if (name !== undefined) await setName({ name });
      if (patch.character || name !== undefined) settingChanged("personality");
      return { ...identity, ...patch, ...(name === undefined ? { name: identity.name } : {}) };
    },
    [setCharacter, setName],
  );
  return { mine, save };
}

/** The day an AI employee was made, written in the browser's own language and time zone. */
export function madeOn(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
