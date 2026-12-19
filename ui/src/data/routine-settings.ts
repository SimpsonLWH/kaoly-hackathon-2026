import { useCalendarList } from "./calendar-list";

export type OwnCalendar = { connection: string; calendarId: string; name: string; primary: boolean; on: boolean };

/** The owner's calendars from every connected account. Undefined while loading. */
export function useOwnCalendars(): OwnCalendar[] | undefined {
  return useCalendarList<OwnCalendar>();
}
