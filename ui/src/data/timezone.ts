import { useQuery } from "../backend/react";
import { useEffect, useRef } from "react";
import { api, convexClient } from "./backend";

// The owner's time zone, from their browser: saved once after sign-in, and again only when it changes
// (users.setTimezone; docs/specs/step-1-assistant.md, section 6, "Time zone"). Nothing on screen changes.

/** The browser's IANA zone, or null if it has none. */
export function browserTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * The zone to save, or null: the stored one isn't known yet (undefined), the browser has none, they match, or this
 * browser already saved this zone. The last keeps two open clients in different zones from overwriting each other
 * forever: another client's save isn't a change here (Sol, PR 7 review).
 */
export function zoneToSave(
  saved: string | null | undefined,
  browser: string | null,
  savedHere: string | null = null,
): string | null {
  if (saved === undefined || !browser || browser === saved || browser === savedHere) return null;
  return browser;
}

// The zone the owner picked on the setup screen. The browser's zone must not replace it when the app opens right after
// setup, nor after a reload: the pick is kept in this browser's storage as well as in memory. It is saved again only if
// the stored zone later differs from the pick (another client, or a later change).
const PICK_KEY = "pemblo.zonePicked";
let pickedInSetup: string | null = null;
export function zonePickedInSetup(zone: string): void {
  pickedInSetup = zone;
  try {
    localStorage.setItem(PICK_KEY, zone);
  } catch {
    // Storage can be blocked; the in-memory pick still covers this page.
  }
}
function pickedZone(): string | null {
  if (pickedInSetup) return pickedInSetup;
  try {
    return localStorage.getItem(PICK_KEY);
  } catch {
    return null;
  }
}

const saveToBackend = (timezone: string) => convexClient().mutation(api.users.setTimezone, { timezone });

/**
 * Saves the browser's zone when it differs from the stored one, once per zone while the app is open: after sign-in,
 * and again only if the browser's own zone changes. A failed save is tried again next sign-in.
 */
export function useSaveTimeZone(save: (timezone: string) => Promise<unknown> = saveToBackend) {
  const me = useQuery(api.users.me, {}) as { savedTimezone?: string | null } | undefined;
  const saved = me?.savedTimezone;
  const savedHere = useRef<string | null>(null);
  useEffect(() => {
    if (saved && saved === pickedZone()) return;
    const zone = zoneToSave(saved, browserTimeZone(), savedHere.current);
    if (!zone) return;
    savedHere.current = zone;
    save(zone).catch(() => undefined);
  }, [saved, save]);
}
