import { useRef, useState } from "react";
import {
  blockLength,
  fromMinutes,
  GRID_END,
  GRID_START,
  MIN_BLOCK,
  moveEdge,
  STEP,
  snapMinutes,
  toMinutes,
} from "./scheduling-model";
import { DAY_NAME } from "./settings-model";
import { WEEKDAYS } from "./types";
import "./pemble-lead.css";
import "./week-view.css";

// Your work week at a glance: one column a day, your work hours shaded, and everything else personal time. Drag on an empty day to
// add hours, drag a block's edge to change them, or use the arrow keys on an edge. Nothing here needs a time typed.

export interface DayHours {
  day: number;
  start: string;
  end: string;
}

const HOUR_PX = 20;
const GRID_HOURS = (GRID_END - GRID_START) / 60;
const LABELS = [6, 9, 12, 15, 18, 21];
const DEFAULT = { start: "09:00", end: "17:00" };

/** "09:00" as "9:00", so a time fits a narrow day. */
const short = (t: string) => t.replace(/^0/, "");

const topOf = (minutes: number) => ((minutes - GRID_START) / 60) * HOUR_PX;

export function WeekView(props: { hours: readonly DayHours[]; onChange: (next: DayHours[]) => void }) {
  const { hours, onChange } = props;
  const [paint, setPaint] = useState<{ day: number; from: number; to: number } | null>(null);
  const [drag, setDrag] = useState<{ day: number; edge: "start" | "end"; at: number } | null>(null);
  const columns = useRef<Record<number, HTMLDivElement | null>>({});

  const minutesAt = (day: number, clientY: number): number => {
    const box = columns.current[day]?.getBoundingClientRect();
    if (!box) return GRID_START;
    return snapMinutes(GRID_START + ((clientY - box.top) / HOUR_PX) * 60);
  };
  const save = (day: number, block: { start: string; end: string } | null) => {
    const rest = hours.filter((h) => h.day !== day);
    onChange((block ? [...rest, { day, ...block }] : rest).sort((a, b) => a.day - b.day));
  };
  const blockOf = (day: number) => hours.find((h) => h.day === day) ?? null;

  return (
    <div className="week" role="group" aria-label="Your work week">
      <div className="week-gutter" aria-hidden="true">
        <span className="week-head" />
        <div className="week-labels" style={{ height: GRID_HOURS * HOUR_PX }}>
          {LABELS.map((h) => (
            <span key={h} style={{ top: topOf(h * 60) }}>
              {String(h).padStart(2, "0")}:00
            </span>
          ))}
        </div>
      </div>
      {WEEKDAYS.map((d, i) => {
        const day = i + 1;
        const block = blockOf(day);
        const live = drag?.day === day ? moveEdge(block ?? DEFAULT, drag.edge, drag.at) : block;
        const painting = paint?.day === day ? paint : null;
        const weekend = day > 5;
        return (
          <div key={d} className={`week-day${weekend ? " weekend" : ""}`}>
            <span className="week-head">{DAY_NAME[d].slice(0, 3)}</span>
            <div
              ref={(el) => {
                columns.current[day] = el;
              }}
              className="week-col"
              style={{ height: GRID_HOURS * HOUR_PX }}
              role="presentation"
              onPointerDown={(e) => {
                if (block || e.target !== e.currentTarget) return;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                const at = minutesAt(day, e.clientY);
                setPaint({ day, from: at, to: at });
              }}
              onPointerMove={(e) => {
                if (paint?.day === day) setPaint({ ...paint, to: minutesAt(day, e.clientY) });
              }}
              onPointerUp={() => {
                if (paint?.day !== day) return;
                const lo = Math.min(paint.from, paint.to);
                const hi = Math.max(paint.from, paint.to);
                // A click with no drag gives the usual 9 to 5; a drag gives what was drawn.
                save(day, hi - lo >= MIN_BLOCK ? { start: fromMinutes(lo), end: fromMinutes(hi) } : DEFAULT);
                setPaint(null);
              }}
            >
              {painting && Math.abs(painting.to - painting.from) > 0 && (
                <div
                  className="week-block painting"
                  style={{
                    top: topOf(Math.min(painting.from, painting.to)),
                    height: Math.abs(topOf(painting.to) - topOf(painting.from)),
                  }}
                />
              )}
              {live && (
                <div
                  className={`week-block${drag?.day === day ? " dragging" : ""}`}
                  style={{
                    top: topOf(toMinutes(live.start)),
                    height: topOf(toMinutes(live.end)) - topOf(toMinutes(live.start)),
                  }}
                >
                  <span className="week-time">
                    {short(live.start)} – {short(live.end)}
                    <span className="week-length"> · {blockLength(live)}</span>
                  </span>
                  {(["start", "end"] as const).map((edge) => (
                    <div
                      key={edge}
                      className={`week-edge ${edge}`}
                      role="slider"
                      tabIndex={0}
                      aria-orientation="vertical"
                      aria-label={`${DAY_NAME[d]} ${edge === "start" ? "start" : "end"}`}
                      aria-valuemin={GRID_START}
                      aria-valuemax={GRID_END}
                      aria-valuenow={toMinutes(live[edge])}
                      aria-valuetext={live[edge]}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        setDrag({ day, edge, at: toMinutes(live[edge]) });
                      }}
                      onPointerMove={(e) => {
                        if (drag?.day === day && drag.edge === edge)
                          setDrag({ ...drag, at: minutesAt(day, e.clientY) });
                      }}
                      onPointerUp={() => {
                        if (drag?.day !== day || drag.edge !== edge) return;
                        save(day, moveEdge(block ?? DEFAULT, edge, drag.at));
                        setDrag(null);
                      }}
                      onKeyDown={(e) => {
                        const step = e.key === "ArrowUp" ? -STEP : e.key === "ArrowDown" ? STEP : 0;
                        if (!step) return;
                        e.preventDefault();
                        save(day, moveEdge(live, edge, toMinutes(live[edge]) + step));
                      }}
                    />
                  ))}
                  <button
                    type="button"
                    className="week-remove"
                    aria-label={`No work on ${DAY_NAME[d]}`}
                    onClick={() => save(day, null)}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
