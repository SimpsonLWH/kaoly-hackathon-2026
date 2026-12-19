import { type ReactNode, useState } from "react";
import { Inert } from "./needs-go";
import { fieldLabel } from "./profile-labels";
import { type ProfileField, shownSuggestion, shownValue } from "./profile-model";
import { cityOnly, maskLast4, type Shape } from "./you-groups";
import type { YouViewProps } from "./you-page";

/** One fact: its value, a quiet "Not sure" when your AI employee is unsure, and a quiet line when newer mail disagrees. */
export function Fact({
  section,
  f,
  props,
  label,
  title,
  shape,
}: {
  section: string;
  f: ProfileField;
  props: YouViewProps;
  label?: string;
  /** The fact shown as a heading (the name at the top of the card) instead of a labelled row. */
  title?: (value: ReactNode) => ReactNode;
  /** A value drawn partly: a number with only its last four showing, or an address as its city until asked. */
  shape?: Shape;
}) {
  const id = `${section}/${f.key}`;
  const working = props.busy.has(id) || props.busy.has(section);
  const revealed = props.revealed[id];
  const value = shownValue(f, revealed);
  const suggestion = shownSuggestion(f, revealed);
  const name = label ?? fieldLabel(f.key);
  const [whole, setWhole] = useState(false);
  // A hidden value is confirmed only once it has been seen, and a newer one only once both were.
  const seen = !f.hidden || (value !== undefined && (f.state !== "suggested" || suggestion !== undefined));
  const shown =
    value !== undefined ? (
      <>
        <Inert
          text={
            shape === "last4"
              ? maskLast4(value)
              : shape === "city" && !whole
                ? cityOnly(value)
                : f.key === "formality"
                  ? value.charAt(0).toUpperCase() + value.slice(1)
                  : value
          }
          newlines="plain"
        />
        {shape === "city" && cityOnly(value) !== value.trim() && (
          <button
            type="button"
            className="you-link you-inline"
            aria-expanded={whole}
            onClick={() => setWhole((w) => !w)}
          >
            {whole ? "Hide" : "Show address"}
          </button>
        )}
      </>
    ) : (
      <span className="you-hidden">Hidden until you ask</span>
    );
  const unsure = f.state === "unconfirmed" && seen;
  const actions = (
    <span className="you-actions">
      {f.hidden && !seen && (
        <button
          type="button"
          className="you-link"
          disabled={working}
          aria-label={`Show: ${name}`}
          onClick={() => props.onReveal(section, f)}
        >
          Show
        </button>
      )}
      {unsure && <span className="you-ask-text">Not sure</span>}
    </span>
  );
  return (
    <div
      className={`${title ? "you-fact you-fact-title" : "you-fact"}${props.lit === id ? " page-flash" : ""}`}
      data-row={id}
    >
      {title ? (
        <div className="you-fact-line">
          {title(shown)}
          {actions}
        </div>
      ) : (
        <div className="you-fact-line">
          <span className="you-label">{name}</span>
          <span className="you-value">{shown}</span>
          {actions}
        </div>
      )}
      {f.state === "suggested" && seen && (
        <p className="you-newer">
          <span>
            {suggestion !== undefined ? (
              <>
                Newer mail suggests <Inert text={suggestion} newlines="plain" />
              </>
            ) : (
              "Newer mail suggests a different value"
            )}
          </span>
          {suggestion !== undefined && (
            <button
              type="button"
              className="you-link"
              disabled={working}
              aria-label={`Use ${suggestion.length > 40 ? "it" : suggestion}, ${name}`}
              onClick={() => props.onConfirm(section, f)}
            >
              Use {suggestion.length > 40 ? "it" : suggestion}
            </button>
          )}
          <button
            type="button"
            className="you-link you-quiet"
            disabled={working}
            aria-label={`Keep mine, ${name}`}
            onClick={() => props.onIgnore(section, f)}
          >
            Keep mine
          </button>
        </p>
      )}
      {f.stillRight && f.state === "confirmed" && !f.hidden && props.onStillRight && (
        <p className="you-newer">
          <span>Still right?</span>
          <button
            type="button"
            className="you-link"
            disabled={working}
            aria-label={`Yes, still right, ${name}`}
            onClick={() => props.onStillRight?.(section, f)}
          >
            Yes
          </button>
        </p>
      )}
    </div>
  );
}

/** A fact the profile does not have: never a blank row; say so quietly, and you can tell your AI employee in the chat above. */
export function MissingFact({ label }: { label: string; kind?: "find" | "tell" }) {
  return (
    <div className="you-fact">
      <div className="you-fact-line">
        <span className="you-label">{label}</span>
        <span className="you-value you-hidden">Not known yet</span>
      </div>
    </div>
  );
}
