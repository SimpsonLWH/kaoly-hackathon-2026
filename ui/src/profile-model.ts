// Pure rules for the "You" page: what each field offers to do, and which fields a section's "Looks right" takes
// (convex/memoryProfile.ts, parity K-04..K-09). A restricted value is hidden until asked for and is never confirmed unseen.

export type FieldState = "unconfirmed" | "confirmed" | "suggested";

export interface ProfileField {
  key: string;
  state: FieldState;
  fieldVersion: number;
  value?: string;
  suggestion?: string;
  hidden?: true;
  /** A confirmed value last confirmed 180 days ago or more: the page asks "Still right?". */
  stillRight?: true;
}

export interface ProfileSection {
  section: string;
  fields: ProfileField[];
  unconfirmed: number;
}

/** What was revealed for a field, with the version it was shown at; a changed field's reveal no longer counts. */
export interface Revealed {
  version: number;
  value?: string;
  suggestion?: string;
}

/** The fields a section's "Looks right" confirms: the ones not yet confirmed that are shown (never a hidden one, never a field
 * with a newer suggestion, which is answered on its own). At most 20, the most one call takes. */
export function sectionConfirmable(fields: readonly ProfileField[]): { key: string; fieldVersion: number }[] {
  return fields
    .filter((f) => f.state === "unconfirmed" && !f.hidden)
    .slice(0, 20)
    .map((f) => ({ key: f.key, fieldVersion: f.fieldVersion }));
}

/** What a field shows now: its value, or the revealed one when it is hidden. Undefined while hidden. */
export function shownValue(field: ProfileField, revealed: Revealed | undefined): string | undefined {
  if (!field.hidden) return field.value;
  return revealed && revealed.version === field.fieldVersion ? revealed.value : undefined;
}

/** The newer value beside a confirmed one, revealed if it was hidden. */
export function shownSuggestion(field: ProfileField, revealed: Revealed | undefined): string | undefined {
  if (!field.hidden) return field.suggestion;
  return revealed && revealed.version === field.fieldVersion ? revealed.suggestion : undefined;
}

/** How many things are waiting on a look, over every section, for the page's summary line. */
export function waiting(sections: readonly ProfileSection[]): number {
  return sections.reduce((n, s) => n + s.fields.filter((f) => f.state !== "confirmed").length, 0);
}

/** The line under the title: how much has been checked. */
export function summaryLine(sections: readonly ProfileSection[]): string {
  const total = sections.reduce((n, s) => n + s.fields.length, 0);
  if (total === 0) return "Nothing here yet. Your AI employee builds this from the email you send.";
  const open = waiting(sections);
  if (open === 0) return "Everything here looks right to you.";
  return `${open} ${open === 1 ? "thing is" : "things are"} waiting for you to say if it looks right.`;
}
