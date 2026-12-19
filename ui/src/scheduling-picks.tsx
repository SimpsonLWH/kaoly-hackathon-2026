import { SettingsSelect } from "./settings-select";

// Scheduling's number settings as dropdowns of set choices, as on the reference (each a 240x36 select at the right of
// its row). The value you have now is always one of the choices, even when it was set another way (in chat, or before
// the choices existed), so opening the list never changes it.

const OFF = "off";

export interface PickOption {
  value: string;
  label: string;
}

/** The choices for a number setting: "off" first when it can be off, then the presets and the current value, in order. */
export function numberChoices(
  presets: readonly number[],
  current: number | undefined,
  label: (n: number) => string,
  off?: string,
): PickOption[] {
  const values = [...new Set([...presets, ...(current === undefined ? [] : [current])])].sort((a, b) => a - b);
  const out = values.map((n) => ({ value: String(n), label: label(n) }));
  return off === undefined ? out : [{ value: OFF, label: off }, ...out];
}

/** The number a choice stands for: undefined for "off". */
export function choiceNumber(value: string): number | undefined {
  if (value === OFF) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const minutes = (n: number) => plural(n, "minute");
export const hours = (n: number) => plural(n, "hour");
export const days = (n: number) => plural(n, "day");

export function NumberPick(props: {
  label: string;
  value: number | undefined;
  presets: readonly number[];
  format: (n: number) => string;
  /** The words for "off"; when given, picking it clears the setting. */
  off?: string;
  onPick: (value: number | undefined) => void;
}) {
  const options = numberChoices(props.presets, props.value, props.format, props.off);
  return (
    <SettingsSelect
      label={props.label}
      value={props.value === undefined ? OFF : String(props.value)}
      options={options}
      onChange={(v) => props.onPick(choiceNumber(v))}
    />
  );
}
