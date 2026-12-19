// The person's agent character and accent (design/mascots/CAST.md). The accent reads `character`
// first, then the older colour field, then Clay. A character's cut-out is web/public/mascots/<slug>.png.
// The accent goes on the agent name, the avatar tint, the "Worked for" chip, the new and unread dots
// and the voice buttons (--agent), and nowhere else.

export const CLAY = "#C08A6A";

export type Character = "bean" | "otter" | "bird" | "owl" | "bear" | "fox" | "seal" | "robot";
export type Personality = "direct" | "warm" | "concise" | "playful" | "formal" | "custom";

export interface CastCharacter {
  id: Character;
  slug: string;
  name: string; // the character's name in the cast
  caption: string; // the CAST word for its default voice
  hex: string; // body colour, the accent
  defaultName: string; // suggested only when the person hasn't named their AI employee yet
  preset: Personality; // the personality it starts with, when the person hasn't changed it
}

export const CAST: readonly CastCharacter[] = [
  { id: "bean", slug: "bean", name: "Bean", caption: "Balanced", hex: CLAY, defaultName: "Pip", preset: "direct" },
  {
    id: "otter",
    slug: "otter",
    name: "Otter",
    caption: "Friendly",
    hex: "#8EA592",
    defaultName: "Moss",
    preset: "warm",
  },
  {
    id: "bird",
    slug: "bird",
    name: "Courier bird",
    caption: "Brief",
    hex: "#8F9FB3",
    defaultName: "Dash",
    preset: "direct",
  },
  { id: "owl", slug: "owl", name: "Owl", caption: "Thorough", hex: "#A199BD", defaultName: "Juno", preset: "formal" },
  {
    id: "bear",
    slug: "bear",
    name: "Bear cub",
    caption: "Careful",
    hex: "#B9A27A",
    defaultName: "Bruno",
    preset: "formal",
  },
  { id: "fox", slug: "fox", name: "Fox", caption: "Quick", hex: "#B08F8F", defaultName: "Rue", preset: "playful" },
  { id: "seal", slug: "seal", name: "Seal", caption: "Calm", hex: "#7FA3A0", defaultName: "Kai", preset: "warm" },
  {
    id: "robot",
    slug: "robot",
    name: "Little robot",
    caption: "Precise",
    hex: "#8C9196",
    defaultName: "Bolt",
    preset: "direct",
  },
];

export const BEAN = CAST[0] as (typeof CAST)[number];

// The colour field the server stored before characters. Each maps onto the character with that body colour.
const LEGACY_COLOUR: Record<string, Character> = {
  teal: "seal",
  indigo: "owl",
  amber: "bear",
  rose: "fox",
  green: "otter",
  slate: "bird",
};

export function castFor(
  identity: { character?: string | null; colour?: string | null } | null | undefined,
): CastCharacter {
  const byId = CAST.find((c) => c.id === identity?.character);
  if (byId) return byId;
  const legacy = identity?.colour ? LEGACY_COLOUR[identity.colour] : undefined;
  return CAST.find((c) => c.id === legacy) ?? BEAN;
}

// The accent: the character's colour, or Clay if neither field is known.
export function agentAccent(
  identity: { character?: string | null; colour?: string | null } | null | undefined,
): string {
  if (!identity?.character && !identity?.colour) return CLAY;
  return castFor(identity).hex;
}

export function mascotUrl(slug: string): string {
  return `/mascots/${slug}.png`;
}

// The accent goes on the document, so the dots, the voice button and the "Worked for" chip read
// --agent wherever they are. The threads sidebar calls this once the identity loads.
export function applyAgentAccent(
  identity: { character?: string | null; colour?: string | null } | null | undefined,
): void {
  document.documentElement.style.setProperty("--agent", agentAccent(identity));
}
