// The hire vote: one vote per visitor session, counters in the Store, and a close that hires the winner once.
import type { Store } from "../contract";
import { CHOICE_KEYS, type ChoiceKey, type ChokePoint } from "./evidence";
import { hireFromEvidence, type HireOpts, type JobSpec } from "./engine";

export const VK = {
  voter: (sid: string) => `hirevote:voter:${sid}`,
  count: (c: ChoiceKey) => `hirevote:count:${c}`,
  closed: "hirevote:closed",
};

export interface Closed { winner: ChoiceKey; tally: Record<ChoiceKey, number>; closed_at: string; spec?: JobSpec }

export const isChoice = (v: unknown): v is ChoiceKey => typeof v === "string" && (CHOICE_KEYS as string[]).includes(v);

export async function tally(store: Store): Promise<Record<ChoiceKey, number>> {
  const counts = await Promise.all(CHOICE_KEYS.map((c) => store.incrBy(VK.count(c), 0)));
  return Object.fromEntries(CHOICE_KEYS.map((c, i) => [c, counts[i]])) as Record<ChoiceKey, number>;
}

export async function myVote(store: Store, sid: string): Promise<ChoiceKey | null> {
  return store.get<ChoiceKey>(VK.voter(sid));
}

/** Counts the vote only on this session's first call; later calls return the first choice. */
export async function castVote(store: Store, sid: string, choice: ChoiceKey): Promise<{ counted: boolean; choice: ChoiceKey }> {
  if (await store.get<Closed>(VK.closed)) return { counted: false, choice: (await myVote(store, sid)) ?? choice };
  const won = await store.setIfAbsent(VK.voter(sid), choice);
  if (!won) return { counted: false, choice: (await myVote(store, sid)) ?? choice };
  await store.incrBy(VK.count(choice), 1);
  return { counted: true, choice };
}

/** Most votes wins; a tie (or no votes) goes to the first choice in card order. */
export function winnerOf(t: Record<ChoiceKey, number>): ChoiceKey {
  return CHOICE_KEYS.reduce((best, c) => (t[c] > t[best] ? c : best), CHOICE_KEYS[0]);
}

/** Close once and hire the winner. A repeat call returns the first result. */
export async function closeVote(store: Store, points: ChokePoint[], o: HireOpts): Promise<{ created: boolean; closed: Closed }> {
  const existing = await store.get<Closed>(VK.closed);
  if (existing?.spec) return { created: false, closed: existing };
  const t = await tally(store);
  const winner = existing?.winner ?? winnerOf(t);
  const point = points.find((p) => p.key === winner)!;
  const first: Closed = { winner, tally: t, closed_at: o.now };
  await store.setIfAbsent(VK.closed, first);
  const locked = (await store.get<Closed>(VK.closed))!;
  const { created, spec } = await hireFromEvidence(store, points.find((p) => p.key === locked.winner) ?? point, o);
  const closed = { ...locked, spec };
  await store.set(VK.closed, closed);
  return { created, closed };
}
