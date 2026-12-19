// The hover caption for every element with data-tip. One box on <body>, positioned against the
// window, so no scroll area, sidebar edge or header can clip it. It opens above the element, flips
// below when there's no room, and stays 8px inside the window's edges. The rail's captions open to
// the right, as the rail sits at the window's left edge.

const GAP = 8;
const EDGE = 8;

export function installTooltips(doc: Document = document): () => void {
  const box = doc.createElement("div");
  box.className = "tip-box";
  box.setAttribute("role", "tooltip");
  box.hidden = true;
  doc.body.appendChild(box);
  let current: HTMLElement | null = null;
  // Leaving plays the 150ms exit before the box is hidden (see hover.css).
  let leaveTimer: number | undefined;

  const place = (el: HTMLElement) => {
    const text = el.getAttribute("data-tip");
    if (!text) return hide();
    current = el;
    window.clearTimeout(leaveTimer);
    box.classList.remove("leaving");
    box.textContent = text;
    box.hidden = false;
    box.classList.toggle("tip-rail", el.closest(".rail") !== null);
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const vw = doc.documentElement.clientWidth;
    const vh = doc.documentElement.clientHeight;
    let left: number;
    let top: number;
    if (el.closest(".rail")) {
      left = r.right + GAP + 2;
      top = r.top + r.height / 2 - b.height / 2;
    } else {
      left = r.left + r.width / 2 - b.width / 2;
      top = r.top - GAP - b.height;
      if (top < EDGE) top = r.bottom + GAP;
    }
    left = Math.min(Math.max(left, EDGE), vw - b.width - EDGE);
    top = Math.min(Math.max(top, EDGE), vh - b.height - EDGE);
    box.style.left = `${Math.round(left)}px`;
    box.style.top = `${Math.round(top)}px`;
  };
  const hide = () => {
    current = null;
    if (box.hidden || box.classList.contains("leaving")) return;
    box.classList.add("leaving");
    leaveTimer = window.setTimeout(() => {
      box.hidden = true;
      box.classList.remove("leaving");
    }, 150);
  };
  const target = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>("[data-tip]") : null);

  const over = (e: Event) => {
    if ((e as Partial<PointerEvent>).pointerType === "touch") return;
    const el = target(e);
    if (el !== current) el ? place(el) : hide();
  };
  const focus = (e: FocusEvent) => {
    const el = target(e);
    if (el?.matches(":focus-visible")) place(el);
  };
  const out = (e: Event) => {
    const to = (e as Partial<PointerEvent>).relatedTarget;
    if (current && !(to instanceof Node && current.contains(to))) hide();
  };

  doc.addEventListener("pointerover", over);
  doc.addEventListener("pointerout", out);
  doc.addEventListener("focusin", focus);
  doc.addEventListener("focusout", hide);
  doc.addEventListener("pointerdown", hide, true);
  doc.addEventListener("scroll", hide, true);
  window.addEventListener("blur", hide);
  return () => {
    doc.removeEventListener("pointerover", over);
    doc.removeEventListener("pointerout", out);
    doc.removeEventListener("focusin", focus);
    doc.removeEventListener("focusout", hide);
    doc.removeEventListener("pointerdown", hide, true);
    doc.removeEventListener("scroll", hide, true);
    window.removeEventListener("blur", hide);
    box.remove();
  };
}
