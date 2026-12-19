// The plain words for the profile's sections and fields (convex/engine/memory/writer.ts SECTION_KEYS, parity K-04..K-09). A card or
// page names a field by these, never by its stored path ("background > location").

export const SECTION_LABEL: Record<string, string> = {
  basics: "Basics",
  contact: "Contact",
  places: "Places",
  work: "Work and study",
  booking: "Booking and buying",
  background: "Background and identity",
  activities: "Activities and contacts",
  style: "How you write",
  preferences: "Preferences",
};

const FIELD_LABEL: Record<string, string> = {
  name: "Your name",
  "preferred name": "What you like to be called",
  pronouns: "Your pronouns",
  birthday: "Your birthday",
  languages: "Languages you speak",
  photo: "Your photo",
  "email addresses": "Your email addresses",
  phone: "Your phone number",
  home: "Where you live",
  work: "Your workplace address",
  delivery: "Where deliveries go",
  manager: "Who you report to",
  course: "What you study",
  seat: "Your seat preference",
  dietary: "Your dietary needs",
  "clothing sizes": "Your clothing sizes",
  "loyalty numbers": "Your loyalty numbers",
  location: "Where you live",
  organisation: "Where you work",
  role: "Your role",
  "school or university": "Where you studied",
  "start date": "When you started",
  recurring_topics: "Topics that come up",
  contacts: "People you write to",
  greeting: "How you greet people",
  "informal sign-off": "Your casual sign-off",
  "formal sign-off": "Your formal sign-off",
  "typical length band": "How long your emails are",
  formality: "How formal you are",
  "words used often": "Words you use often",
  "words avoided": "Words you avoid",
  favourites: "Your favourites",
  writing: "How you like things written",
  standing_rules: "Your standing rules",
};

/** A key with its marks taken out and a capital first: "some_new key" is "Some new key". */
function humanise(text: string): string {
  const words = text.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Something about you";
}

/** The label for a section, or its humanised name when it isn't one the page knows. */
export function sectionLabel(section: string): string {
  return Object.hasOwn(SECTION_LABEL, section) ? (SECTION_LABEL[section] as string) : humanise(section);
}

/** The label for a field. Only the last part of a path (after any ">") is used, so an unknown field still reads as words. */
export function fieldLabel(key: string): string {
  const last = key.split(">").pop()?.trim() ?? key;
  const known = last.toLowerCase();
  return Object.hasOwn(FIELD_LABEL, known) ? (FIELD_LABEL[known] as string) : humanise(last);
}
