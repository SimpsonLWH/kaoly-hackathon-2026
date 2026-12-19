// Alert levels, threshold and channels (docs/specs/step-2p-proactive.md, section 5.8). Pure: no database. The level comes from the judge's
// validated importance through a fixed table (the judge outputs neither the level nor a channel); the owner's threshold and channel per level
// decide what is sent beyond the app's list. Every alert is in the app's list whatever the settings say: a level below the threshold, or an
// app channel, only means nothing else is sent.
// The flag that says texting is live (section 5.3). Off, a text channel falls back to email.
export const TEXTING_FLAG = "proactive.texting";

export type Level = "watch" | "important" | "urgent";
export type Threshold = "all" | "important" | "urgent";
export type AlertChannel = "app" | "email" | "text";
// Each level goes to any mix of channels at once (owner decision, 1 Nov). An empty set, or only the app, sends nothing beyond the app's list.
export type AlertChannels = Record<Level, AlertChannel[]>;
// What may be stored: a level written before channels became a set holds one channel. Read it with `channelsOf`.
export type StoredChannels = Record<Level, AlertChannel | AlertChannel[]>;
export type Delivery = "inbox" | "email" | "text";

// The shipped baseline (lead-approved, 31 October): threshold Important or urgent; Urgent by text, the rest in the app; the fallback on.
export const BASELINE_THRESHOLD: Threshold = "important";
// Where approval requests and scheduling messages go when nothing is stored (the web app reads these too).
export const DEFAULT_APPROVAL_WAYS: AlertChannel[] = ["app"];
export const DEFAULT_SCHEDULING_WAYS: AlertChannel[] = ["app", "email"];
export const BASELINE_CHANNELS: AlertChannels = { watch: ["app"], important: ["app"], urgent: ["text"] };

const ORDER: AlertChannel[] = ["app", "email", "text"];

// One level's stored value as a set: in the fixed order with no repeats; a single channel becomes a one-item set.
export function channelSet(value: AlertChannel | AlertChannel[]): AlertChannel[] {
  const given = new Set(Array.isArray(value) ? value : [value]);
  return ORDER.filter((c) => given.has(c));
}

// The stored levels as sets.
export function channelsOf(stored: StoredChannels | undefined): AlertChannels {
  const base = stored ?? BASELINE_CHANNELS;
  const set = channelSet;
  return { watch: set(base.watch), important: set(base.important), urgent: set(base.urgent) };
}

// Importance 0, 1, 2 from the validated judge output (lib/judgeOutput.ts) are Watch, Important, Urgent.
export function levelOf(importance: number): Level {
  return importance >= 2 ? "urgent" : importance === 1 ? "important" : "watch";
}

const RANK: Record<Level, number> = { watch: 0, important: 1, urgent: 2 };
const FLOOR: Record<Threshold, number> = { all: 0, important: 1, urgent: 2 };

export type AlertSettings = {
  threshold?: Threshold;
  channels?: StoredChannels;
  emailFallback?: boolean;
  // Whether texting is live (section 5.3); until it is, a text channel falls back to email.
  textLive: boolean;
  // The owner's email switch (25.1): off sends no email at all.
  emailOn: boolean;
};

// The channels one alert is delivered on. The app's list is always first; a push channel is added only at or above the threshold.
export function deliveryFor(level: Level, s: AlertSettings): Delivery[] {
  if (RANK[level] < FLOOR[s.threshold ?? BASELINE_THRESHOLD]) return ["inbox"];
  const chosen = channelsOf(s.channels)[level];
  const wantsText = chosen.includes("text");
  const textGoes = wantsText && s.textLive;
  // Email was chosen, or text was chosen and isn't live: email, unless the owner turned the fallback off, or turned email off.
  const wantsEmail = chosen.includes("email") || (wantsText && !s.textLive && s.emailFallback !== false);
  const out: Delivery[] = ["inbox"];
  if (wantsEmail && s.emailOn) out.push("email");
  if (textGoes) out.push("text");
  return out;
}
