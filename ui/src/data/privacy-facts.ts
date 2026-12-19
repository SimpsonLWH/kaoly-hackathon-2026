import { useQuery } from "../backend/react";
import { api } from "./backend";

// What Pemblo says about your data and who helps (convex/consentStatements.ts `statements`; docs/specs/consent-compliance.md section 5).
// The same for everyone, and only claims that are confirmed. Read only while consent records are on (`consent.mine.enabled`).

export type PrivacyFacts = {
  statements: { id: string; area: string; claim: string }[];
  processors: { name: string; receives: string; region: string }[];
};

export function usePrivacyFacts(): PrivacyFacts | undefined {
  const mine = useQuery(api.consent.mine, {});
  return useQuery(api.consentStatements.statements, mine?.enabled ? {} : "skip") as PrivacyFacts | undefined;
}
