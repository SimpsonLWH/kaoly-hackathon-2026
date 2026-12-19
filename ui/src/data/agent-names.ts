import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import { api } from "./backend";

// The name the owner gave their AI employee, and what they asked to be called (convex/assistantNames.ts), live. A name is saved by the page
// and the page updates when the stored value changes; a refusal is shown in plain words. Null while loading.

export interface AgentNames {
  agentName: string | null;
  callName: string | null;
}

export function useAgentNames() {
  const names = useQuery(api.assistantNames.get, {}) as AgentNames | undefined;
  const me = useQuery(api.users.me, {}) as { name: string | null } | undefined;
  const setAgent = useMutation(api.assistantNames.setAgentName);
  const setCall = useMutation(api.assistantNames.setCallName);
  const [problem, setProblem] = useState<string | null>(null);
  const save = useCallback(
    /** Saves one name; false when it did not go through (the reason is in `problem`). Empty puts the default back. */
    async (which: "agent" | "call", name: string): Promise<boolean> => {
      setProblem(null);
      try {
        await (which === "agent" ? setAgent : setCall)({ name });
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [setAgent, setCall],
  );
  return { names, ownerName: me?.name ?? null, problem, save };
}
