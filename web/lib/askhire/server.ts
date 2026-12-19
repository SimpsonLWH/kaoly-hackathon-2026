// Route glue for the ask-and-hire flow: the shared store and the Parts coordinator's own hire as the parts path.
import { hireParts } from "../parts/hire";
import { consumePending } from "../dispatch/consume";
import { loadTables, store } from "../parts/runtime";
import type { ChoiceKey } from "../hire/evidence";
import { hireForBottleneck, type HireDeps } from "./service";

export function askHireDeps(s = store()): HireDeps {
  return {
    hireParts: async () => {
      const t = loadTables();
      const now = new Date().toISOString();
      await hireParts(s, { tables: t, now, session_id: null });
      await consumePending(s, t, now);
    },
  };
}

/** Hire for one bottleneck on the shared store, then run its first task. */
export function hireShared(key: ChoiceKey) {
  const s = store();
  return hireForBottleneck(s, key, askHireDeps(s));
}
