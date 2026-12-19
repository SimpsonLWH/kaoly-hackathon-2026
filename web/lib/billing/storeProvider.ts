// Store used by the billing routes. The integrator calls setBillingStore(sharedStore) at startup
// (or replaces this module) so billing writes land in the shared event store.
import type { Store } from "../contract";
import { createMemoryStore } from "./memoryStore";

let current: Store | null = null;
export function setBillingStore(s: Store): void { current = s; }
export function getBillingStore(): Store {
  if (!current) current = createMemoryStore();
  return current;
}
