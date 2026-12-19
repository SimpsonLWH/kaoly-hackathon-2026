import { useQuery } from "./backend/react";
import { Component, type ReactNode, useEffect, useSyncExternalStore } from "react";
import { api } from "./data/backend";
import { enabled } from "./features";

// Whether contacts are switched on for this person (convex/a2a.ts `enabled`). Read once above the pages and kept in a small store,
// so the Settings list can hide the Contacts page for everyone it isn't on for. Until it says yes, or if it can't be read, the page is hidden.

let on = false;
const listeners = new Set<() => void>();

export function setContactsOn(value: boolean) {
  if (on === value) return;
  on = value;
  for (const l of listeners) l();
}

export const contactsOn = () => on;

/** Re-renders when contacts turn on or off for this person. */
export function useContactsOn(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => on,
  );
}

class Quietly extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("Contacts couldn't be read.", error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Source() {
  const value = useQuery(api.a2a.enabled, {}) as boolean | undefined;
  useEffect(() => {
    setContactsOn(value === true);
    return () => setContactsOn(false);
  }, [value]);
  return null;
}

export function ContactsFlag() {
  if (!enabled("contacts")) return null;
  return (
    <Quietly>
      <Source />
    </Quietly>
  );
}
