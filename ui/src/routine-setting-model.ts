// The routine settings controls in plain data (docs/specs/step-4-routines.md section 3; parity rows 11.46, 11.47, 11.49, 11.50).
// Pure, so what a control sends is checked without drawing anything. The backend checks every value again (engine/routines/settings.ts).

export type LabelRule = { name: string; rule: string; color?: string; autoArchive: boolean };

/** Setting types the edit form draws a control for. */
export const CONTROL_TYPES = new Set([
  "text",
  "textarea",
  "criteria",
  "toggle",
  "select",
  "string_list",
  "multi_select",
  "label_config",
  "calendars",
  "connect",
  "people",
]);

/** One item per line; blanks and repeats are dropped. */
export function listFromText(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/\n+/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
}

export const textFromList = (list: unknown): string =>
  Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").join("\n") : "";

/** The saved value as a list of strings. */
export const stringsOf = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];

/** The saved value as label rules, dropping anything that isn't one. */
export function labelsOf(value: unknown): LabelRule[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((x) => {
    const o = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
    if (typeof o.name !== "string") return [];
    return [
      {
        name: o.name,
        rule: typeof o.rule === "string" ? o.rule : "",
        ...(typeof o.color === "string" ? { color: o.color } : {}),
        autoArchive: o.autoArchive === true,
      },
    ];
  });
}

export const blankLabel = (): LabelRule => ({ name: "", rule: "", autoArchive: false });

/** What is wrong with the labels, in plain words, or null. Blank rows are dropped on save, so only half-filled ones count. */
export function labelsProblem(labels: LabelRule[]): string | null {
  for (const l of labels) {
    if (!l.name.trim() && !l.rule.trim()) continue;
    if (!l.name.trim()) return "Give every label a name.";
    if (!l.rule.trim()) return `Say which mail gets the label "${l.name.trim()}".`;
  }
  return null;
}

/** The labels as saved: trimmed, blank rows gone. */
export const labelsToSave = (labels: LabelRule[]): LabelRule[] =>
  labels.filter((l) => l.name.trim() || l.rule.trim()).map((l) => ({ ...l, name: l.name.trim(), rule: l.rule.trim() }));

/** A setting's saved value in words, for the read-only list. */
export function shownValue(type: string, value: unknown, options: { value: string; label: string }[] | null): string {
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (type === "label_config")
    return labelsOf(value)
      .map((l) => l.name)
      .join(", ");
  if (Array.isArray(value)) {
    const names = new Map((options ?? []).map((o) => [o.value, o.label]));
    return stringsOf(value)
      .map((v) => names.get(v) ?? v)
      .join(", ");
  }
  if (typeof value === "string") return options?.find((o) => o.value === value)?.label ?? value;
  return "";
}

/** The saved calendar ids, plus ticked ids the owner's list no longer has, so an unticked-by-accident calendar is never lost silently. */
export function calendarRows(
  all: { calendarId: string; name: string }[],
  picked: string[],
): { id: string; name: string }[] {
  const known = new Set(all.map((c) => c.calendarId));
  return [
    ...all.map((c) => ({ id: c.calendarId, name: c.name })),
    ...picked.filter((id) => !known.has(id)).map((id) => ({ id, name: id })),
  ];
}

/** Ticks or unticks one id, keeping the list order stable. */
export const toggled = (list: string[], id: string, on: boolean): string[] =>
  on ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id);

/** The edited settings ready to save: label lists trimmed with blank rows gone. Gives the first thing wrong instead when a label is half filled. */
export function readyEdits(
  settings: { id: string; type: string; label?: string; maxItems?: number | null }[],
  edits: Record<string, unknown>,
): { edits: Record<string, unknown> } | { problem: string } {
  const out = { ...edits };
  for (const s of settings) {
    const over =
      s.id in out && Array.isArray(out[s.id])
        ? limitProblem(s.label ?? "This list", (out[s.id] as unknown[]).length, s.maxItems)
        : null;
    if (over) return { problem: over };
    if (s.type !== "label_config" || !(s.id in out)) continue;
    const labels = labelsOf(out[s.id]);
    const problem = labelsProblem(labels);
    if (problem) return { problem };
    out[s.id] = labelsToSave(labels);
  }
  return { edits: out };
}

/** Saved multi-select choices that the routine no longer offers are dropped, so one of them never blocks a save the owner can't fix. */
export function dropUnoffered(
  settings: { id: string; type: string; options: { value: string }[] | null }[],
  values: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...values };
  for (const s of settings) {
    if (s.type !== "multi_select" || !(s.id in out)) continue;
    const offered = new Set((s.options ?? []).map((o) => o.value));
    out[s.id] = stringsOf(out[s.id]).filter((v) => offered.has(v));
  }
  return out;
}

/** "Topics takes up to 20 items; there are 23. Remove 3." or null while the list fits (or has no limit). */
export function limitProblem(label: string, count: number, max: number | null | undefined): string | null {
  if (max === null || max === undefined || count <= max) return null;
  const extra = count - max;
  return `${label} takes up to ${max} items; there are ${count}. Remove ${extra}.`;
}
