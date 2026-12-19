import { useState } from "react";
import { useSetCalendarOn } from "./data/calendar-list";
import type { CalendarInfo } from "./scheduling-model";
import { Switch } from "./settings-parts";

/** Calendars in the order the card lists them: each account's main calendar first, then the rest by name. */
export function calendarOrder(calendars: readonly CalendarInfo[]): CalendarInfo[] {
  return [...calendars].sort((a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name));
}

/** The accounts the calendars come from, in the order their first calendar appears; an account with no address is named by its calendars alone. */
export function byAccount(
  calendars: readonly CalendarInfo[],
  emailOf: (connection: string) => string | undefined,
): { connection: string; email: string | undefined; calendars: CalendarInfo[] }[] {
  const groups = new Map<string, CalendarInfo[]>();
  for (const c of calendars) groups.set(c.connection, [...(groups.get(c.connection) ?? []), c]);
  return [...groups].map(([connection, list]) => ({
    connection,
    email: emailOf(connection),
    calendars: calendarOrder(list),
  }));
}

/**
 * The reference's Calendars card body: for each account a 6px box on the faint fill, its address on top, then each
 * calendar with a Primary tag and a switch for whether the AI employee reads it by default. An account's main calendar
 * always stays on. Only the main calendar shows until "Show N more" opens the rest.
 */
export function CalendarPicks(props: {
  calendars: readonly CalendarInfo[];
  emailOf: (connection: string) => string | undefined;
  setProblem: (p: string | null) => void;
}) {
  const setOn = useSetCalendarOn();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  return (
    <div className="cal-picks">
      {byAccount(props.calendars, props.emailOf).map((account) => {
        const opened = open.has(account.connection);
        const first = account.calendars.filter((c) => c.primary);
        const shown = opened || first.length === 0 ? account.calendars : first;
        const hidden = account.calendars.length - shown.length;
        return (
          <div className="cal-box" key={account.connection}>
            {account.email && <h4 className="cal-account">{account.email}</h4>}
            {shown.map((c) => (
              <div className="cal-row" key={`${c.connection}:${c.calendarId}`}>
                <span className="cal-name">
                  {c.name}
                  {c.primary && <span className="cal-tag">Primary</span>}
                </span>
                <Switch
                  label={`Read ${c.name}`}
                  on={c.on || c.primary}
                  disabled={c.primary}
                  onChange={(on) => {
                    props.setProblem(null);
                    setOn(c.connection, c.calendarId, on).catch(() =>
                      props.setProblem("That calendar couldn't be changed. Try again."),
                    );
                  }}
                />
              </div>
            ))}
            {(hidden > 0 || (opened && account.calendars.length > first.length && first.length > 0)) && (
              <button
                type="button"
                className="cal-more"
                aria-expanded={opened}
                onClick={() => {
                  const next = new Set(open);
                  if (opened) next.delete(account.connection);
                  else next.add(account.connection);
                  setOpen(next);
                }}
              >
                {opened ? "Show less" : `Show ${hidden} more`}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
