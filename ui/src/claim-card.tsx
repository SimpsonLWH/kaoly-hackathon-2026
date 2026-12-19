import { useEffect, useRef, useState } from "react";
import type { ClaimView, GroupCard } from "./data/wiki";
import "./claim-card.css";

// A claim set against the data. Adapted from Construct Design: the card, serif title, tag, thin bar and
// rail from `stage-progress`; the pen stroke over the old figure and the digit reels from `promo-code`;
// the unit set smaller beside the digits from `battery-split`. Their curves and timings are kept.

const ACCENT: Record<NonNullable<GroupCard["verdict"]>["tone"], string> = {
  bad: "#f2642a",
  good: "#3f9a62",
  mid: "#6d5cf0",
  none: "#6d5cf0",
};
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/* promo-code `Roll`: every digit a strip of 0-9 slid into place, keyed from the right. */
function Roll({ value, on }: { value: string; on: boolean }) {
  const chars = value.split("");
  return (
    <span className="clm-roll" aria-hidden>
      {chars.map((ch, i) => {
        const k = chars.length - i;
        if (!/\d/.test(ch)) return <span key={`s${k}${ch}`}>{ch}</span>;
        return (
          <span key={k} className="clm-reel">
            <span className="clm-size">{ch}</span>
            <span
              className="clm-strip"
              style={{ transform: `translateY(${on ? -Number(ch) * 10 : 0}%)`, transitionDelay: `${120 + (k - 1) * 50}ms` }}
            >
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** True once the card has been seen (at once without IntersectionObserver or with reduced motion). */
function useSeen() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, seen };
}

const saidText = (c: ClaimView) => ("words" in c.said ? c.said.words : `${c.said.value} ${c.said.unit}`.trim());

export function ClaimCard({ card, claim, big, onOpen }: { card: GroupCard; claim: ClaimView; big: boolean; onOpen: () => void }) {
  const { ref, seen } = useSeen();
  const tone = card.verdict?.tone ?? "none";
  const said = saidText(claim);
  const label = `${card.title}. ${claim.by} said: ${claim.quote} ${card.verdict?.word ?? ""}. Said ${said}${claim.data ? `; the data shows ${claim.data.value} ${claim.data.unit}` : ""}.`;
  return (
    <div
      ref={ref}
      className={`clm${big ? " clm-big" : ""}`}
      data-seen={seen}
      style={{ "--clm-acc": ACCENT[tone] } as React.CSSProperties}
    >
      <button type="button" className="clm-open" onClick={onOpen} aria-label={label}>
        <span className="clm-glow" aria-hidden />
        <span className="clm-head">
          <span className="clm-tag">{card.verdict?.word ?? card.kind}</span>
          <q className="clm-quote">{claim.quote}</q>
          <span className="clm-by">{claim.by}</span>
        </span>
        <span className="clm-fig">
          <span className="clm-was">
            <span className="clm-was-label">Said</span>
            <s className="clm-was-value" data-strike={tone === "bad"}>
              {said}
            </s>
          </span>
          {claim.data ? (
            <span className="clm-now">
              <Roll value={claim.data.value} on={seen} />
              <span className="clm-unit">{claim.data.unit}</span>
            </span>
          ) : (
            <span className="clm-none">{claim.note ?? "The data has no figure to check this."}</span>
          )}
          {claim.data?.extra && <span className="clm-extra">{claim.data.extra} excl. VAT</span>}
          {claim.bars && (
            <span className="clm-bars" aria-hidden>
              <span className="clm-bar clm-bar-said">
                <i style={{ transform: `scaleX(${seen ? claim.bars.said : 0})` }} />
              </span>
              <span className="clm-bar">
                <i style={{ transform: `scaleX(${seen ? claim.bars.data : 0})` }} />
              </span>
            </span>
          )}
        </span>
        <span className="clm-rail">
          <span className="clm-facts">{card.facts} facts</span>
          <span className="clm-go">Open the page →</span>
        </span>
      </button>
    </div>
  );
}
