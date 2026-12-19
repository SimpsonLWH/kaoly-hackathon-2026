import { useMutation, useQuery } from "../backend/react";
import { useState } from "react";
import { plainError } from "../request";
import { api } from "./backend";

// The owner's consent choices (convex/consent.ts `mine` and `record`; docs/specs/consent-compliance.md section 3). The server keeps an
// append-only log; the newest answer of a kind is the current one. `enabled` is false while the backend flag `consent.records` is off.

export type ChoiceKind = "marketing_email" | "cookies_analytics" | "ai_training";
export type Answer = { granted: boolean; version: string; at: number };
export type ConsentView = {
  enabled: boolean;
  current: { terms: string; privacy: string };
  pending: ("terms" | "privacy")[];
  answers: Partial<Record<"terms" | "privacy" | ChoiceKind, Answer>>;
};

/** The version of the wording the choices show; the server stores whatever short text the page names. */
export const CHOICE_VERSION = "2026-11-03";

/** The two-letter country in the browser's language, as reported (not proof of where the person is); the server works out the region. */
export function browserCountry(language: string | undefined): string | undefined {
  const region = language?.split("-").find((part, i) => i > 0 && /^[A-Za-z]{2}$/.test(part));
  return region?.toUpperCase();
}

export function useConsentChoices() {
  const mine = useQuery(api.consent.mine, {}) as ConsentView | undefined;
  const record = useMutation(api.consent.record);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<ChoiceKind | null>(null);
  return {
    mine,
    problem,
    busy,
    set: async (kind: ChoiceKind, granted: boolean) => {
      setProblem(null);
      setBusy(kind);
      try {
        await record({
          kind,
          granted,
          version: CHOICE_VERSION,
          country: browserCountry(typeof navigator === "undefined" ? undefined : navigator.language),
        });
      } catch (err) {
        setProblem(plainError(err));
      } finally {
        setBusy(null);
      }
    },
  };
}
