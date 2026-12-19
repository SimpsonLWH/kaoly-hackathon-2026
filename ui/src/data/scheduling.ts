import { useMutation, useQuery } from "../backend/react";
import { useCallback, useState } from "react";
import { plainError } from "../request";
import type { Area, CalendarInfo, Prefs, Trip } from "../scheduling-model";
import { api } from "./backend";
import { useCalendarList } from "./calendar-list";

// The owner's scheduling preferences (one profile for Work, one for Personal) and zones (convex/schedulingPrefs.ts), live. Each
// change shows at once and is kept; a refusal is put in plain words and the live value comes back.

export interface Zones {
  home?: string;
  trips: Trip[];
}

export type Profiles = Record<Area, Prefs>;

export function useScheduling() {
  const profiles = useQuery(api.schedulingPrefs.getAll, {}) as Profiles | undefined;
  const calendars = useCalendarList<CalendarInfo>();
  const zones = useQuery(api.schedulingPrefs.getZones, {}) as Zones | undefined;
  const setPrefs = useMutation(api.schedulingPrefs.set).withOptimisticUpdate((store, { prefs: next, area }) => {
    const now = store.getQuery(api.schedulingPrefs.getAll, {});
    if (now) store.setQuery(api.schedulingPrefs.getAll, {}, { ...now, [area ?? "work"]: next });
  });
  const setZones = useMutation(api.schedulingPrefs.setZones).withOptimisticUpdate((store, next) => {
    store.setQuery(
      api.schedulingPrefs.getZones,
      {},
      { ...(next.home === undefined ? {} : { home: next.home }), trips: next.trips },
    );
  });
  const [problem, setProblem] = useState<string | null>(null);

  const savePrefs = useCallback(
    /** Saves the preferences; false when it did not go through (the reason is in `problem`). */
    async (area: Area, next: Prefs): Promise<boolean> => {
      setProblem(null);
      try {
        await setPrefs({ prefs: next, area });
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [setPrefs],
  );
  const saveZones = useCallback(
    async (next: Zones): Promise<boolean> => {
      setProblem(null);
      try {
        await setZones({ ...(next.home === undefined ? {} : { home: next.home }), trips: next.trips });
        return true;
      } catch (err) {
        setProblem(plainError(err));
        return false;
      }
    },
    [setZones],
  );
  return { profiles, calendars, zones, problem, setProblem, savePrefs, saveZones };
}
