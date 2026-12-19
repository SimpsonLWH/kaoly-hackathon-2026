import { useQuery } from "../backend/react";
import { makeFunctionReference } from "../backend/server";
import { useRef } from "react";

// The people the owner knows (convex/people.ts `search`, `relationships`), read-only. Only used while the "people-search" switch is on,
// so a page without that backend never asks for it.

export interface PersonMatch {
  name: string | null;
  email: string;
  relationship: string | null;
}

const searchRef = makeFunctionReference<"query", { q: string }, PersonMatch[]>("people:search");
const namesRef = makeFunctionReference<"query", { emails: string[] }, { email: string; name: string }[]>(
  "people:names",
);
const relationshipsRef = makeFunctionReference<
  "query",
  { emails: string[] },
  { email: string; relationship: string }[]
>("people:relationships");

export function usePeople(on: boolean, typed: string, emails: readonly string[]) {
  const q = typed.trim();
  const matches = useQuery(searchRef, on && q ? { q } : "skip");
  const rels = useQuery(relationshipsRef, on && emails.length > 0 ? { emails: emails.slice(0, 100) } : "skip");
  const named = useQuery(namesRef, on && emails.length > 0 ? { emails: emails.slice(0, 100) } : "skip");
  return {
    matches: matches ?? [],
    names: Object.fromEntries((named ?? []).map((n) => [n.email.toLowerCase(), n.name])) as Record<string, string>,
    relationships: Object.fromEntries((rels ?? []).map((r) => [r.email.toLowerCase(), r.relationship])) as Record<
      string,
      string
    >,
  };
}

/** For the composer's @ menu: the people you know that match what is typed after the @ (null when no @ is open). While the next
 * answer loads, the last one stays, so the list doesn't blink away between keystrokes. */
export function useKnownPeople(query: string | null): PersonMatch[] {
  const q = query?.trim() ?? "";
  const found = useQuery(searchRef, q ? { q } : "skip");
  const last = useRef<PersonMatch[]>([]);
  if (!q) last.current = [];
  else if (found !== undefined) last.current = found;
  return q ? last.current : [];
}
