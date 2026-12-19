import "./chip-set.css";

// A row of chips you can switch on and off in any combination (the way an alert reaches you). Each chip says whether it is on.

export function ChipSet<T extends string>(props: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: readonly T[];
  disabled?: boolean;
  onChange: (value: T, on: boolean) => void;
}) {
  return (
    <div className="chip-set" role="group" aria-label={props.label}>
      {props.options.map((o) => {
        const on = props.value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            className={`chip-toggle${on ? " on" : ""}`}
            aria-pressed={on}
            disabled={props.disabled}
            onClick={() => props.onChange(o.value, !on)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
