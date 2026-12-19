import { useMutation, useQuery } from "../backend/react";
import type { FunctionReturnType } from "../backend/server";
import { api } from "./backend";

// What was found about one person (convex/researchedPeople.ts), live: facts, things only a name supports, and promises found in your mail.

export type Dossier = NonNullable<FunctionReturnType<typeof api.researchedPeople.forSlug>>;

/** The person's findings: undefined while loading, null when there is no such person. */
export function useDossier(slug: string): {
  dossier: Dossier | null | undefined;
  research: (email: string) => Promise<unknown>;
} {
  const dossier = useQuery(api.researchedPeople.forSlug, { slug });
  const research = useMutation(api.researchedPeople.research);
  return { dossier, research: (email) => research({ email }) };
}
