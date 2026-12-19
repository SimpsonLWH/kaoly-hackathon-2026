import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { enabled } from "./features";
import { TIcon } from "./glyphs";

// The agent card: at rest the preview is clipped with a 24px fade at the
// right edge, only when it overflows. On hover, after 600ms, the content scrolls once, linearly, at 35px/s
// until its end is in view, the fade switches to both edges, and the edit and share icons appear at the
// right, with the text clipped 52px short of them. Leaving resets everything at once.
const SCROLL_PX_PER_S = 35;

export function AgentCard({
  accent,
  onOpen,
  onEdit,
  children,
}: {
  accent: string;
  onOpen: () => void;
  onEdit: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);

  // The rest fade: on only while the preview overflows the clip.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const v = el.querySelector<HTMLElement>(".agent-viewport");
      const c = el.querySelector<HTMLElement>(".agent-content");
      if (v && c) {
        if (c.offsetWidth > v.clientWidth) v.dataset.over = "";
        else delete v.dataset.over;
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Leaving: the fade goes back to what the rest width needs.
  const rest = () => {
    const v = root.current?.querySelector<HTMLElement>(".agent-viewport");
    const c = root.current?.querySelector<HTMLElement>(".agent-content");
    if (!v || !c) return;
    // Measured a frame later, once the hover width is gone.
    requestAnimationFrame(() => {
      if (c.offsetWidth > v.clientWidth) v.dataset.over = "";
      else delete v.dataset.over;
    });
  };

  // On hover: how far the text must travel, and how long that takes at 35px/s. CSS runs the scroll.
  const start = () => {
    const el = root.current;
    const v = el?.querySelector<HTMLElement>(".agent-viewport");
    const c = el?.querySelector<HTMLElement>(".agent-content");
    if (!v || !c) return;
    // The card is already hovered here, so the clip is already 52px narrower than at rest.
    const dist = Math.max(0, Math.ceil(c.offsetWidth - v.clientWidth));
    c.style.setProperty("--agent-dist", `${dist}px`);
    c.style.setProperty("--agent-dur", `${dist / SCROLL_PX_PER_S}s`);
    // Hovering narrows the clip for the icons, so text that fitted at rest can overflow now: the
    // fade and the scroll both follow the hovered width.
    if (dist > 0) {
      c.dataset.scroll = "";
      v.dataset.over = "";
    } else delete c.dataset.scroll;
  };

  return (
    <div
      ref={root}
      className="agent-card"
      style={{ "--agent": accent } as CSSProperties}
      onPointerEnter={start}
      onPointerLeave={rest}
    >
      <button type="button" className="agent-main" onClick={onOpen}>
        {children}
      </button>
      {enabled("agent-identity") && (
        <span className="agent-actions">
          <button
            type="button"
            className="agent-action"
            aria-label="Edit AI employee"
            data-tip="Edit AI employee"
            onClick={onEdit}
          >
            <TIcon name="pencil" size={14} />
          </button>
          <button
            type="button"
            className="agent-action"
            aria-label="Share AI employee"
            data-tip="Sharing an AI employee isn't on the website yet"
            disabled
          >
            <TIcon name="share" size={14} />
          </button>
        </span>
      )}
    </div>
  );
}
