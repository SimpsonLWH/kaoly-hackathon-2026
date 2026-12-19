import { useAction, useMutation, useQuery } from "../backend/react";
import { useEffect, useRef } from "react";
import type { Id } from "../backend/data-model";
import { api } from "./backend";

/**
 * The owner's calendars from every connected account (convex/calendarPrefs.ts). When the list comes back empty the accounts that were never
 * listed are listed once, and the list fills in by itself: until then a connected Calendar showed "No calendars are connected yet".
 */
export function useCalendarList<T>(): T[] | undefined {
  const rows = useQuery(api.calendarPrefs.list, {}) as T[] | undefined;
  const ensure = useAction(api.calendarPrefs.ensureListed);
  const asked = useRef(false);
  const empty = rows !== undefined && rows.length === 0;
  useEffect(() => {
    if (!empty || asked.current) return;
    asked.current = true;
    ensure({}).catch(() => {
      // Nothing to show for it: the empty line stays and the next visit tries again.
    });
  }, [empty, ensure]);
  return rows;
}

/** Switches one calendar on or off for the reads that default to every calendar that is on. The main calendar stays on. */
export function useSetCalendarOn() {
  const setOn = useMutation(api.calendarPrefs.setOn);
  return (connection: string, calendarId: string, on: boolean) =>
    setOn({ connection: connection as Id<"connections">, calendarId, on });
}
