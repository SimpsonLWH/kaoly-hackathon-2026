import type { ProfileField, ProfileSection } from "./profile-model";

// How the You page lays the profile out: six groups, each a list of facts looked up by the key the profile stores them under.
// A fact the profile does not have yet still gets a row, with a quiet way to fill it in. Payment details are never shown.

export type Shape = "last4" | "city";

export interface FactSpec {
  label: string;
  /** The profile keys this fact may be stored under, best first. */
  keys: string[];
  /** Missing: "find" (I can find it in your mail and calendar) or "tell" (only you know). */
  missing: "find" | "tell";
  shape?: Shape;
}

export interface GroupSpec {
  id: "basics" | "contact" | "places" | "work" | "booking" | "writing";
  title: string;
  facts: FactSpec[];
}

export const GROUPS: GroupSpec[] = [
  {
    id: "basics",
    title: "Basics",
    facts: [
      { label: "Preferred name", keys: ["preferred name"], missing: "tell" },
      { label: "Pronouns", keys: ["pronouns"], missing: "tell" },
      { label: "Birthday", keys: ["birthday", "date of birth"], missing: "tell" },
      { label: "Languages", keys: ["languages", "language"], missing: "find" },
    ],
  },
  {
    id: "contact",
    title: "Contact",
    facts: [{ label: "Phone", keys: ["phone", "phone number", "mobile"], missing: "tell" }],
  },
  {
    id: "places",
    title: "Places",
    facts: [
      { label: "Home", keys: ["home", "location", "home address"], missing: "find" },
      { label: "Work", keys: ["work", "work location", "office", "work address"], missing: "find" },
      {
        label: "Delivery address",
        keys: ["delivery", "delivery address", "shipping address"],
        missing: "tell",
        shape: "city",
      },
    ],
  },
  {
    id: "work",
    title: "Work and study",
    facts: [
      { label: "Role", keys: ["role", "job title"], missing: "find" },
      { label: "Company", keys: ["organisation", "company", "employer"], missing: "find" },
      { label: "Team or manager", keys: ["manager", "team"], missing: "find" },
      { label: "University", keys: ["school or university", "university"], missing: "find" },
      { label: "Course", keys: ["course", "degree", "subject"], missing: "find" },
      { label: "Started", keys: ["start date"], missing: "find" },
    ],
  },
  {
    id: "booking",
    title: "Booking and buying",
    facts: [
      { label: "Seat preference", keys: ["seat", "seat preference"], missing: "tell" },
      { label: "Food and drink", keys: ["dietary", "dietary needs", "diet"], missing: "tell" },
      { label: "Clothing sizes", keys: ["clothing sizes", "sizes", "clothing size"], missing: "tell" },
      {
        label: "Loyalty numbers",
        keys: ["loyalty numbers", "loyalty", "frequent flyer"],
        missing: "find",
        shape: "last4",
      },
    ],
  },
  {
    id: "writing",
    title: "How you write",
    facts: [
      { label: "Greeting", keys: ["greeting"], missing: "find" },
      { label: "Sign-off", keys: ["informal sign-off", "formal sign-off", "sign-off"], missing: "find" },
      { label: "How formal you are", keys: ["formality"], missing: "find" },
    ],
  },
];

const norm = (key: string) => key.split(">").pop()?.trim().toLowerCase() ?? key.toLowerCase();

/** Keys that hold payment details. They are never drawn, even if the profile somehow has one. */
const PAYMENT = /card|payment|iban|cvv|cvc|sort code|bank|account number|routing|pan\b/i;
export const isPayment = (key: string): boolean => PAYMENT.test(key);

export interface Placed {
  section: string;
  field: ProfileField;
}

/** The first field stored under any of the keys, with the section it is in. */
export function findFact(sections: readonly ProfileSection[], keys: readonly string[]): Placed | undefined {
  for (const key of keys)
    for (const s of sections) {
      const field = s.fields.find((f) => norm(f.key) === key && !isPayment(f.key));
      if (field) return { section: s.section, field };
    }
  return undefined;
}

/** Fields the groups above did not place (never payment details, never the name shown on top). */
export function unplaced(sections: readonly ProfileSection[]): Placed[] {
  const used = new Set(
    GROUPS.flatMap((g) => g.facts.flatMap((f) => f.keys)).concat(["name", "photo", "email addresses"]),
  );
  return sections.flatMap((s) =>
    s.fields.filter((f) => !used.has(norm(f.key)) && !isPayment(f.key)).map((field) => ({ section: s.section, field })),
  );
}

/** A loyalty-style number with all but the last four characters masked. */
export function maskLast4(value: string): string {
  return value.replace(/[A-Za-z0-9]+/g, (w) => (w.length > 4 ? `${"•".repeat(w.length - 4)}${w.slice(-4)}` : w));
}

/** The city of an address: the part after the street, without a postcode. The whole address if it can't be told. */
export function cityOnly(value: string): string {
  const parts = value
    .split(/,|\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return value.trim();
  const city = (parts[1] as string)
    .replace(/\s+[A-Z0-9]{2,4}\s?[0-9][A-Z]{2}$/i, "")
    .replace(/\s+\d{4,6}$/, "")
    .trim();
  return city || (parts[0] as string);
}
