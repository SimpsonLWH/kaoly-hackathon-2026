// Let Dispatch consume every pending handoff (Tom accepted jobs, Parts stock candidates). Idempotent.
import { getStore } from "../store";
import { consumePending } from "./consume";
import { loadTables } from "../parts/data";

export async function runDispatch(now = new Date().toISOString()) {
  return consumePending(getStore(), loadTables(), now);
}
