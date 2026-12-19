import { motion, useReducedMotion } from "motion/react";
import { type CSSProperties, type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import { BrandIcon } from "./brand-icon";
import { channelsApi, type ReachStatus } from "./channels-api";
import { type GlyphName, TIcon } from "./glyphs";
import { errorText } from "./settings-parts";
import "./reach-dialog.css";
import { useFocusTrap } from "./focus-trap";

// The "Other ways to reach <agent>" dialog, measured at 1440 wide: a 540px card with a
// character tile over a row of overlapping channel tiles, then one row per way to reach the agent.
// Pemblo shows Email and Text Messaging only (Slack, an iPhone app and a Mac app are left out for now;
// owner, 3 Nov). Nothing here invents a number, a code or a download.
//
// Motion (measured): the backdrop fades in 150ms; the card fades and scales from 0.95 in 200ms;
// the character tile fades in 550ms; the channel tiles fade in 180ms ease-out, 70ms apart, from 200ms.
// Closing is instant (no exit animation). Under prefers-reduced-motion everything is a plain fade.

/** A channel in the dialog: a real brand mark (brand-icon.tsx), or `app`, the agent's character in its own tile. */
export type ChannelMark = "imessage" | "app";

/** A channel's mark at `size` px, in its brand colours. `app` is the agent's character. */
export function ChannelGlyph({ name, size, slug }: { name: ChannelMark; size: number; slug?: string }) {
  if (name === "app") {
    return <img src={`/mascots/${slug ?? "bean"}.png`} alt="" width={size} height={size} className="reach-app-mark" />;
  }
  return <BrandIcon name={name} size={size} />;
}

export const CHANNEL_TILES: { name: string; brand: ChannelMark }[] = [{ name: "Text Messaging", brand: "imessage" }];

const TILE_STAGGER_S = 0.07;
const TILE_DELAY_S = 0.2;
const TILE_FADE_S = 0.18;

/** The header's pill of channel dots: opens the dialog. It is 34 by 28 with one 20px dot. */
export function ReachTrigger(props: { ref?: Ref<HTMLButtonElement>; agentName: string; onOpen: () => void }) {
  return (
    <button
      ref={props.ref}
      type="button"
      className="reach-trigger"
      aria-label={`Other ways to reach ${props.agentName}`}
      data-tip={`Other ways to reach ${props.agentName}`}
      onClick={props.onOpen}
    >
      {TRIGGER_BRANDS.map((brand) => (
        <span key={brand} className="reach-dot" aria-hidden="true">
          <ChannelGlyph name={brand} size={12} />
        </span>
      ))}
    </button>
  );
}

const TRIGGER_BRANDS: ChannelMark[] = ["imessage"];

export function ReachDialog(props: {
  agentName: string;
  agentSlug: string;
  accent: string;
  onClose: () => void;
  returnFocus: HTMLElement | null;
}) {
  useFocusTrap();
  const { agentName, agentSlug, accent, onClose, returnFocus } = props;
  const reduced = useReducedMotion();
  const dialog = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<ReachStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dialog.current?.focus();
    const back = returnFocus;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      back?.focus();
    };
  }, [onClose, returnFocus]);

  useEffect(() => {
    channelsApi
      .reach()
      .then(setStatus)
      .catch((err) => setError(errorText(err)));
  }, []);

  const address = status?.email?.address ?? null;

  return (
    <>
      <motion.div
        className="reach-scrim"
        aria-hidden="true"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15, ease: "linear" }}
      />
      <motion.div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reach-title"
        tabIndex={-1}
        className="reach-dialog"
        style={{ "--reach-accent": accent } as CSSProperties}
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
        transition={{ duration: reduced ? 0.15 : 0.2, ease: "linear" }}
      >
        <h2 id="reach-title" className="reach-title">
          Other ways to reach {agentName}
        </h2>
        <button type="button" className="reach-close" aria-label="Close" onClick={onClose}>
          <TIcon name="close" size={16} />
        </button>
        <div className="reach-body">
          <div className="reach-hero">
            <div className="reach-character">
              <img src={`/mascots/${agentSlug}.png`} alt="" width={134} height={134} />
            </div>
            <div className="reach-stack" aria-hidden="true">
              {CHANNEL_TILES.map((t, i) => (
                <motion.span
                  key={t.name}
                  className="reach-tile"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={
                    reduced
                      ? { duration: 0.15 }
                      : { duration: TILE_FADE_S, ease: [0, 0, 0.58, 1], delay: TILE_DELAY_S + i * TILE_STAGGER_S }
                  }
                >
                  <ChannelGlyph name={t.brand} size={t.brand === "app" ? 44 : 30} slug={agentSlug} />
                </motion.span>
              ))}
            </div>
          </div>

          <Row
            icon="mail"
            title="Email"
            detail={address || !status ? "" : `${agentName} doesn't have an address yet.`}
            detailContent={
              address ? (
                <>
                  Email {agentName} directly at <a href={`mailto:${address}`}>{address}</a>
                </>
              ) : undefined
            }
          >
            {!status && !error && <p className="reach-caption">Loading…</p>}
            {error && (
              <p className="reach-caption" role="alert">
                {error}
              </p>
            )}
          </Row>

          <Row icon="imessage" title="Text Messaging" detail={textDetail(agentName, status)} last>
            {status && !status.text && <p className="reach-caption">Not available on Pemblo yet.</p>}
          </Row>
        </div>
      </motion.div>
    </>
  );
}

/** The Text Messaging line: the number to text, or that your phone is already connected. */
function textDetail(agentName: string, status: ReachStatus | null): string {
  const text = status?.text;
  if (!text) return `Text ${agentName} from your phone.`;
  return text.connected
    ? `Your phone is connected. Text ${agentName} at ${text.number}.`
    : `Text ${agentName} at ${text.number} from your phone.`;
}

/** A row's icon in a bordered tile: the channel's brand mark, or Email's outline glyph. The apps show the character bare. */
function RowIcon({ icon, slug }: { icon: GlyphName | ChannelMark; slug: string }) {
  if (icon === "app")
    return (
      <span className="reach-row-brand" aria-hidden="true">
        <ChannelGlyph name="app" size={40} slug={slug} />
      </span>
    );
  if (isChannel(icon))
    return (
      <span className="reach-row-icon" aria-hidden="true">
        <ChannelGlyph name={icon} size={22} />
      </span>
    );
  return (
    <span className="reach-row-icon" aria-hidden="true">
      <TIcon name={icon} size={20} />
    </span>
  );
}

function isChannel(icon: GlyphName | ChannelMark): icon is ChannelMark {
  return icon === "imessage" || icon === "app";
}

function Row(props: {
  icon: GlyphName | ChannelMark;
  slug?: string;
  title: string;
  detail: string;
  detailContent?: ReactNode;
  beta?: boolean;
  last?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="reach-row">
      <RowIcon icon={props.icon} slug={props.slug ?? "bean"} />
      <div className={`reach-row-body${props.last ? " last" : ""}`}>
        <div className="reach-row-head">
          <h3>
            {props.title}
            {props.beta && <span className="reach-beta">Beta</span>}
          </h3>
          <p>{props.detailContent ?? props.detail}</p>
        </div>
        {props.children && <div className="reach-row-actions">{props.children}</div>}
      </div>
    </section>
  );
}
