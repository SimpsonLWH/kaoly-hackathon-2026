// The account menu's spend line: what the person has spent today, and how much of their daily
// limit that is when a team has set one. Pure, so the numbers can be tested.

import { dollars } from "./team-settings-model";

export interface SpendToday {
  spentUsd: number;
  // The team's daily limit for this person, or null when none is set.
  limitUsd: number | null;
}

export interface SpendMeter {
  right: string;
  // Share of the limit used, 0 to 100, or null when there is no limit to show a bar against.
  pct: number | null;
}

export function spendMeter(spend: SpendToday): SpendMeter {
  if (spend.limitUsd === null || spend.limitUsd <= 0) return { right: dollars(spend.spentUsd), pct: null };
  const pct = Math.min(100, Math.max(0, (spend.spentUsd / spend.limitUsd) * 100));
  return { right: `${dollars(spend.spentUsd)} of ${dollars(spend.limitUsd)}`, pct: Math.round(pct * 10) / 10 };
}
