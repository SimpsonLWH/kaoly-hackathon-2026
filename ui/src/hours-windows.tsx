import { useState } from "react";
import { TIcon } from "./glyphs";
import { WeekView } from "./week-view";

type DayHours = { day: number; start: string; end: string };

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// The week runs Monday to Sunday, as the week view does.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** "09:00" → "9 AM", "13:30" → "1:30 PM". */
export function clock(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  const half = h >= 12 && h < 24 ? "PM" : "AM";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${m ? `:${String(m).padStart(2, "0")}` : ""} ${half}`;
}

/** Days in week order, runs of three or more joined: [1,2,3,4,5] → "Mon–Fri", [1,3] → "Mon, Wed". */
export function dayRange(days: readonly number[]): string {
  const at = days.map((d) => ORDER.indexOf(d)).sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < at.length; ) {
    let j = i;
    while (j + 1 < at.length && at[j + 1] === (at[j] ?? 0) + 1) j++;
    const from = DAY[ORDER[at[i] ?? 0] ?? 0] ?? "";
    const to = DAY[ORDER[at[j] ?? 0] ?? 0] ?? "";
    if (j - i >= 2) parts.push(`${from}–${to}`);
    else for (let k = i; k <= j; k++) parts.push(DAY[ORDER[at[k] ?? 0] ?? 0] ?? "");
    i = j + 1;
  }
  return parts.join(", ");
}

/** Days with the same hours make one window: "Mon–Fri · 9 AM–5 PM". */
export function windowsOf(hours: readonly DayHours[]): { key: string; label: string }[] {
  const groups = new Map<string, number[]>();
  for (const h of hours) {
    const key = `${h.start}-${h.end}`;
    groups.set(key, [...(groups.get(key) ?? []), h.day]);
  }
  return [...groups.entries()]
    .map(([key, days]) => {
      const [start = "", end = ""] = key.split("-");
      return {
        key,
        first: Math.min(...days.map((d) => ORDER.indexOf(d))),
        label: `${dayRange(days)} · ${clock(start)}–${clock(end)}`,
      };
    })
    .sort((a, b) => a.first - b.first)
    .map(({ key, label }) => ({ key, label }));
}

/**
 * Working hours as the reference lists them: one row per window with Edit, and Add window under them. Edit and Add
 * window open the week view in place, where hours are drawn and dragged.
 */
export function HoursWindows(props: { hours: readonly DayHours[]; onChange: (next: DayHours[]) => void }) {
  const [open, setOpen] = useState(false);
  const windows = windowsOf(props.hours);
  return (
    <div className="hours-windows">
      <div className="hours-box">
        {windows.map((w) => (
          <button
            type="button"
            key={w.key}
            className="hours-row"
            aria-expanded={open}
            aria-label={`Edit ${w.label}`}
            onClick={() => setOpen(!open)}
          >
            <span className="hours-row-label">{w.label}</span>
            <span className="hours-row-edit" aria-hidden="true">
              Edit
            </span>
          </button>
        ))}
        <button type="button" className="hours-add" aria-expanded={open} onClick={() => setOpen(true)}>
          <TIcon name="plus" size={16} />
          Add window
        </button>
      </div>
      {open && (
        <div className="hours-editor">
          <WeekView hours={props.hours} onChange={props.onChange} />
        </div>
      )}
    </div>
  );
}
