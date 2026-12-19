import type { SourceRef } from "../contract";

export type WikiPageType =
  | "company"
  | "branch"
  | "department"
  | "source"
  | "document"
  | "interview"
  | "topic"
  | "contradiction"
  | "employee";

/** One grounded statement. Every fact carries at least one SourceRef. */
export interface WikiFact {
  id: string;
  text: string;
  sources: SourceRef[];
  /** Optional machine-readable value (counts, cents, ratios) computed from data. */
  value?: number | string;
  unit?: "count" | "cents" | "ratio" | "days" | "minutes" | "text";
}

export interface WikiContradiction {
  claim: string;
  claimed_by: string; // role, e.g. "Chief Operating Officer (interview 03)"
  claim_sources: SourceRef[];
  finding: string;
  finding_sources: SourceRef[];
  verdict: "contradicted" | "partly_supported" | "supported" | "not_measurable";
}

export interface WikiPage {
  slug: string;
  type: WikiPageType;
  title: string;
  summary: string;
  tags: string[];
  /** Employee ids (contract Employee.id) for which this page is in scope. */
  employees: string[];
  facts: WikiFact[];
  contradiction?: WikiContradiction;
  related: string[];
}

export interface WikiIndex {
  version: 1;
  built_at: string;
  export_date: string;
  pages: WikiPage[];
}

export interface WikiSearchHit {
  slug: string;
  title: string;
  type: WikiPageType;
  score: number;
  summary: string;
  matched_facts: WikiFact[];
}
