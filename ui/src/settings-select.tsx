import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { TIcon } from "./glyphs";

// The dropdown for Settings: a button that shows the value, and a menu of options below it.
// Arrow keys move through the menu, Return or Space picks, and Escape closes just the menu (the
// event stops here, so the dialog around it stays open).
export function SettingsSelect(props: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  icon?: ReactNode;
}) {
  const { label, value, options, onChange } = props;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value)?.label ?? value;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  function openMenu() {
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  }

  function pick(i: number) {
    const o = options[i];
    if (o && o.value !== value) onChange(o.value);
    setOpen(false);
    trigger.current?.focus();
  }

  function onKey(e: KeyboardEvent) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className="settings-select-wrap" ref={wrap}>
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the trigger keeps focus and points aria-activedescendant at the active item so screen readers announce it */}
      <button
        ref={trigger}
        type="button"
        className="settings-select"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKey}
      >
        {props.icon && (
          <span className="settings-select-icon" aria-hidden="true">
            {props.icon}
          </span>
        )}
        <span className="settings-select-value">{current}</span>
        <TIcon name="chevronDown" size={14} className="settings-select-chev" />
      </button>
      {open && (
        // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: the list keeps its native ul/li markup for the existing styles; the ARIA role is set on purpose
        <ul id={listId} role="listbox" aria-label={label} className="settings-menu">
          {options.map((o, i) => (
            // biome-ignore lint/a11y/useFocusableInteractive: focus stays in the field that drives this list (arrow keys move the active option via aria-activedescendant), so these items are not tab stops
            // biome-ignore lint/a11y/useKeyWithClickEvents: keyboard selection is handled by the trigger's onKeyDown; this item only handles pointer clicks
            <li
              key={o.value}
              id={`${listId}-${i}`}
              // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: the list keeps its native ul/li markup for the existing styles; the ARIA role is set on purpose
              role="option"
              aria-selected={o.value === value}
              className={`settings-menu-item${i === active ? " active" : ""}`}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <span>{o.label}</span>
              {o.value === value && <TIcon name="check" size={14} className="settings-menu-check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
