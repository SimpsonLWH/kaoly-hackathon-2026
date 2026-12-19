import { useQuery } from "./backend/react";
import { useEffect } from "react";
import { agentAccent, applyAgentAccent, castFor } from "./agent-accent";
import { api } from "./data/backend";
import { AGENT_NAME } from "./thread-panel-model";

/** Your AI employee's name and character, for the pages where it speaks first and every place its face shows. The name is the one you gave
 * it, the character the one you picked; until they load, or before you choose, the defaults. */
export function useAgentLook(): {
  name: string;
  slug: string;
  /** The character's colour. */
  accent: string;
  /** Whether you have given it a name. */
  named: boolean;
} {
  const names = useQuery(api.assistantNames.get, {}) as { agentName: string | null } | undefined;
  const mine = useQuery(api.yourPemble.get, {}) as { character: string } | undefined;
  const identity = mine ? { character: mine.character } : null;
  const accent = agentAccent(identity);
  // The accent goes on the page, so the dots and chips that read --agent follow the character.
  useEffect(() => {
    if (identity) applyAgentAccent(identity);
  }, [mine?.character]);
  return {
    name: names?.agentName || AGENT_NAME,
    slug: castFor(identity).slug,
    accent,
    named: Boolean(names?.agentName),
  };
}
