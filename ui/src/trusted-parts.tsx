import { type ReactNode, useEffect, useRef, useState } from "react";
import "./trusted-rows.css";

// Small pieces for People you trust: up to three faces (initials) for a group, and the ⋯ menu on a row.

const TONES = ["#C08A6A", "#8A9BC0", "#8AB09A", "#B08AB0", "#C0B08A"];

/** The first letter of a name or address. */
const initial = (s: string): string => (s.replace(/^@/, "").trim()[0] ?? "?").toUpperCase();

export function AvatarStack({ people }: { people: readonly string[] }) {
  const shown = people.slice(0, 3);
  return (
    <span className="avatar-stack" aria-hidden="true">
      {shown.map((p, i) => (
        // The first three of a short fixed list; position is the identity (two entries can share a first letter).
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        <span key={i} className="avatar-chip" style={{ background: TONES[i % TONES.length], zIndex: 3 - i }} title={p}>
          {initial(p)}
        </span>
      ))}
    </span>
  );
}

export interface MenuItem {
  label: string;
  onSelect: () => void;
  /** A check beside the item that is how it is now. */
  on?: boolean;
  danger?: boolean;
}

/** A ⋯ button that opens a short menu; Escape, a click outside or a choice closes it. */
export function RowMenu({ label, items }: { label: string; items: MenuItem[] }): ReactNode {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <span className="kebab" ref={box}>
      <button
        type="button"
        className="kebab-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        ⋯
      </button>
      {open && (
        <div className="kebab-pop" role="menu" aria-label={label}>
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              className={`kebab-item${it.danger ? " danger" : ""}`}
              onClick={() => {
                setOpen(false);
                it.onSelect();
              }}
            >
              <span>{it.label}</span>
              {it.on && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
