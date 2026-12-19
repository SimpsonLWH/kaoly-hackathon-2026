import { AnimatePresence, motion } from "motion/react";
import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type GlyphName, TIcon } from "./glyphs";
import { usePop } from "./motion";
import "./popup-menu.css";

// The dropdown menu (Radix, measured on Powers, Wiki people and Library): a 6px card with 4px
// padding, 33px rows (14px text, 6px 8px padding, 4px radius), 30px group labels in 12px semibold
// grey, 1px rules between groups, and a tick on the chosen radio row. It opens 8px under its trigger
// with a 150ms pop, and closes on a press outside it, on Escape, or once a row is chosen.

export type MenuRow = {
  label: string;
  onSelect: () => void;
  /** A radio row: the tick shows when checked. */
  checked?: boolean;
  danger?: boolean;
  disabled?: boolean;
  icon?: GlyphName;
  /** A note under a disabled row, saying why it is off. */
  note?: string;
};
export type MenuGroup = { label?: string; rows: MenuRow[] };

export function PopupMenu(props: {
  /** The trigger's accessible name. */
  label: string;
  /** What the trigger shows. */
  trigger: ReactNode;
  triggerClass?: string;
  groups: MenuGroup[];
  /** Which edge the menu lines up with. */
  align?: "start" | "end";
  /** Where the tick sits: a tick at the right on Powers, and a radio dot at the left on Wiki people. */
  tick?: "left" | "right";
  width?: number;
  className?: string;
  /** Opens above its trigger (a control at the bottom of the screen, such as the composer's). */
  up?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const align = props.align ?? "end";
  const pop = usePop(`${props.up ? "bottom" : "top"} ${align === "end" ? "right" : "left"}`);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  // Arrow keys move between the rows (wrapping), Home and End jump to the ends. From the trigger, the first Down lands on the first row.
  const onKeys = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (!open || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const rows = [...(root.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])];
    if (!rows.length) return;
    e.preventDefault();
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? rows.length - 1
          : e.key === "ArrowDown"
            ? (at + 1) % rows.length
            : (at - 1 + rows.length) % rows.length;
    rows[next]?.focus();
  };

  const radio = props.groups.some((g) => g.rows.some((r) => r.checked !== undefined));
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the key handler only catches arrow keys bubbling up from the trigger and the rows, both real buttons
    <div className={`tm-wrap${props.className ? ` ${props.className}` : ""}`} ref={root} onKeyDown={onKeys}>
      <button
        type="button"
        className={props.triggerClass ?? "tm-trigger"}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={props.label}
        onClick={() => setOpen((o) => !o)}
      >
        {props.trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            key="menu"
            role="menu"
            aria-label={props.label}
            className={`tm-menu tm-${align}${props.tick === "left" ? " tm-tick-left" : ""}${props.up ? " tm-up" : ""}`}
            {...pop}
            style={{ ...pop.style, ...(props.width ? { minWidth: props.width } : {}) }}
          >
            {props.groups.map((g, gi) => (
              <div key={g.label ?? gi} role="group" aria-label={g.label}>
                {/* biome-ignore lint/a11y/useFocusableInteractive: a decorative menu divider; a separator is not a focus target, so it needs no tab stop */}
                {/* biome-ignore lint/a11y/useAriaPropsForRole: a decorative menu divider; a separator is not a focus target, so it needs no tab stop */}
                {gi > 0 && <div role="separator" className="tm-rule" />}
                {g.label && <div className="tm-label">{g.label}</div>}
                {g.rows.map((r) => (
                  // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-checked is only set when the role is menuitemradio (see the role on the line above)
                  <button
                    key={r.label}
                    type="button"
                    role={r.checked !== undefined ? "menuitemradio" : "menuitem"}
                    aria-checked={r.checked !== undefined ? r.checked : undefined}
                    disabled={r.disabled}
                    className={`tm-row${r.danger ? " danger" : ""}${radio ? " radio" : ""}`}
                    onClick={() => {
                      setOpen(false);
                      r.onSelect();
                    }}
                  >
                    {r.icon && <TIcon name={r.icon} size={16} />}
                    <span className="tm-text">
                      {r.label}
                      {r.note && <span className="tm-note">{r.note}</span>}
                    </span>
                    {r.checked && (
                      <span className="tm-tick" aria-hidden="true">
                        {props.tick === "left" ? <span className="tm-dot" /> : <TIcon name="tick" size={16} />}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
