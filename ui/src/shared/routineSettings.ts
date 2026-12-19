// The routine settings validator (docs/specs/step-4-routines.md, section 3). Pure: no Convex imports. A routine's settings schema
// lives with the routine (stock: in code; owned: on its version), and every save runs the values through validateSettings.
// A bad value is refused with the field's id, so the card and the page can point at it.

export const MAX_FREE_TEXT = 4_000;
export const MAX_LIST_ITEMS = 100;

export const SETTING_TYPES = [
  "select",
  "textarea",
  "text",
  "toggle",
  "string_list",
  "multi_select",
  "label_config",
  "criteria",
  "calendars",
  "connect",
  "time",
  "delivery",
  "people",
  "agent_email",
] as const;
export type SettingType = (typeof SETTING_TYPES)[number];

export type SettingField = {
  id: string;
  type: SettingType;
  label: string;
  help?: string;
  default?: unknown;
  // select and multi_select: the choices.
  options?: { value: string; label: string }[];
  // A limit below the global one for text, or for a list's length.
  maxLength?: number;
  maxItems?: number;
  required?: boolean;
  // Shown (and kept) only while another field has this value (11.52).
  showWhen?: { field: string; value: unknown };
  hidden?: boolean;
};

export type SettingsResult =
  | { ok: true; values: Record<string, unknown> }
  | { ok: false; field: string; reason: string };

// Checks one free-text value (saved-prompt validation, 8.4). Returns the refusal reason, or null when the text passes.
export type FreeTextCheck = (text: string) => string | null;

type One = { ok: true; value: unknown } | { ok: false; reason: string };
const good = (value: unknown): One => ({ ok: true, value });
const bad = (reason: string): One => ({ ok: false, reason });

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function text(field: SettingField, value: unknown, check?: FreeTextCheck): One {
  if (typeof value !== "string") return bad("must be text");
  const cap = Math.min(field.maxLength ?? MAX_FREE_TEXT, MAX_FREE_TEXT);
  if (value.length > cap) return bad(`is longer than ${cap} characters`);
  if (field.type === "textarea" || field.type === "criteria") {
    const refusal = check?.(value);
    if (refusal) return bad(refusal);
  }
  return good(value);
}

// One email address as kept: trimmed and lowercase, with a single @, no spaces, and a dot after the @. Null when it is not one.
export function cleanEmail(text: string): string | null {
  const email = text.trim().toLowerCase();
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email) ? email : null;
}

function strings(field: SettingField, value: unknown, allowed?: Set<string>): One {
  if (!Array.isArray(value)) return bad("must be a list");
  const cap = Math.min(field.maxItems ?? MAX_LIST_ITEMS, MAX_LIST_ITEMS);
  if (value.length > cap) return bad(`has more than ${cap} items`);
  for (const item of value) {
    if (typeof item !== "string") return bad("must be a list of text");
    if (item.length > MAX_FREE_TEXT) return bad(`has an item longer than ${MAX_FREE_TEXT} characters`);
    if (allowed && !allowed.has(item)) return bad("has a choice that isn't offered");
  }
  return good(value);
}

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

function oneValue(field: SettingField, value: unknown, check?: FreeTextCheck): One {
  switch (field.type) {
    case "select": {
      const ok = typeof value === "string" && (field.options ?? []).some((o) => o.value === value);
      return ok ? good(value) : bad("isn't one of the choices");
    }
    case "text":
    case "textarea":
    case "criteria":
      return text(field, value, check);
    case "toggle":
      return typeof value === "boolean" ? good(value) : bad("must be on or off");
    case "string_list":
    case "calendars":
      return strings(field, value);
    case "people": {
      const listed = strings(field, value);
      if (!listed.ok) return listed;
      const emails: string[] = [];
      for (const item of value as string[]) {
        const email = cleanEmail(item);
        if (email === null) return bad("has an entry that isn't an email address");
        if (!emails.includes(email)) emails.push(email);
      }
      return good(emails);
    }
    case "multi_select":
      return strings(field, value, new Set((field.options ?? []).map((o) => o.value)));
    case "label_config": {
      if (!Array.isArray(value)) return bad("must be a list");
      if (value.length > MAX_LIST_ITEMS) return bad(`has more than ${MAX_LIST_ITEMS} labels`);
      const labels: Record<string, unknown>[] = [];
      for (const item of value) {
        if (!isObject(item) || typeof item.name !== "string" || item.name.trim() === "")
          return bad("has a label with no name");
        if (typeof item.rule !== "string") return bad("has a label with no rule");
        if (item.name.length > 200 || item.rule.length > MAX_FREE_TEXT) return bad("has a label that is too long");
        if (item.color !== undefined && typeof item.color !== "string") return bad("has a label with a bad colour");
        if (typeof item.autoArchive !== "boolean") return bad("has a label with no archive choice");
        const refusal = check?.(item.rule);
        if (refusal) return bad(refusal);
        // Only the known keys are kept: an extra property would carry text the checks never saw.
        labels.push({
          name: item.name,
          rule: item.rule,
          ...(item.color !== undefined ? { color: item.color } : {}),
          autoArchive: item.autoArchive,
        });
      }
      return good(labels);
    }
    case "connect":
    case "agent_email":
      return value === null || value === undefined ? good(null) : bad("takes no value");
    case "time": {
      if (!isObject(value) || typeof value.time !== "string" || !HH_MM.test(value.time))
        return bad("needs a time like 07:30");
      const days = value.weekdays;
      const okDays =
        Array.isArray(days) && days.length <= 7 && days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
      return okDays ? good({ time: value.time, weekdays: days }) : bad("needs weekdays from 0 to 6");
    }
    case "delivery": {
      if (!isObject(value)) return bad("must be a delivery choice");
      const channels = value.channels;
      const okChannels =
        Array.isArray(channels) &&
        channels.length <= 3 &&
        channels.every((c) => c === "inbox" || c === "email" || c === "text");
      if (!okChannels) return bad("has a channel that isn't offered");
      if (value.timing !== "on_finish" && value.timing !== "at_time") return bad("needs a timing");
      if (value.timing === "at_time" && (typeof value.atTime !== "string" || !HH_MM.test(value.atTime)))
        return bad("needs a time");
      if (typeof value.onlyIfSomething !== "boolean") return bad("needs the quiet choice");
      return good({
        channels,
        timing: value.timing,
        ...(value.timing === "at_time" ? { atTime: value.atTime } : {}),
        onlyIfSomething: value.onlyIfSomething,
      });
    }
  }
}

// A schema is well formed when its ids are unique, select-like fields have options, and showWhen names an earlier field.
export function checkSchema(schema: readonly SettingField[]): string | null {
  const seen = new Set<string>();
  for (const field of schema) {
    if (!/^[a-z][a-z0-9_]*$/.test(field.id)) return `${field.id}: bad id`;
    if (seen.has(field.id)) return `${field.id}: used twice`;
    if ((field.type === "select" || field.type === "multi_select") && !field.options?.length)
      return `${field.id}: no options`;
    if (field.showWhen && !seen.has(field.showWhen.field))
      return `${field.id}: showWhen names a field that isn't before it`;
    seen.add(field.id);
  }
  return null;
}

// Validates a routine's setting values against its schema. Unknown ids are refused. A field whose showWhen doesn't hold is
// dropped, not stored. A missing value takes the field's default; a required field with neither is refused.
export function validateSettings(
  schema: readonly SettingField[],
  input: Record<string, unknown>,
  check?: FreeTextCheck,
): SettingsResult {
  const ids = new Set(schema.map((f) => f.id));
  for (const key of Object.keys(input))
    if (!ids.has(key)) return { ok: false, field: key, reason: "isn't a setting of this routine" };
  const values: Record<string, unknown> = {};
  for (const field of schema) {
    if (field.showWhen && values[field.showWhen.field] !== field.showWhen.value) continue;
    const given = Object.hasOwn(input, field.id) ? input[field.id] : field.default;
    if (given === undefined) {
      if (field.required) return { ok: false, field: field.id, reason: "is needed" };
      continue;
    }
    const one = oneValue(field, given, check);
    if (!one.ok) return { ok: false, field: field.id, reason: one.reason };
    values[field.id] = one.value;
  }
  return { ok: true, values };
}
