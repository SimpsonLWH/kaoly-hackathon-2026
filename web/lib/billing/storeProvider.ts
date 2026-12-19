// Store used by the billing routes: the shared foundation store. Tests can inject another one.
import type { Store } from "../contract";
import { getStore } from "../store";

let current: Store | null = null;
export function setBillingStore(s: Store | null): void { current = s; }
export function getBillingStore(): Store {
  return current ?? getStore();
}
