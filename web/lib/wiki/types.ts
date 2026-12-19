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
  /** The build-time title before it was made plain (keeps the file name for Technical details). */
  source_title?: string;
  /** The build-time summary before the prose headline replaced it. */
  source_summary?: string;
  /** Readable version of the page, written at build time (scripts/wiki/prose.ts). */
  prose?: WikiProse;
}

/** One plain line and the ids of the page facts it rests on. */
export interface WikiProseLine {
  text: string;
  facts: string[];
}

export interface WikiProse {
  /** Plain page title (slug unchanged). */
  title: string;
  headline: string;
  bullets: WikiProseLine[];
  why: string;
  /** Contradiction pages only. */
  said?: WikiProseLine;
  data?: WikiProseLine;
  verdict?: string;
  /** Overview only: the contradiction pages to read next. */
  links?: string[];
  by: "claude" | "fallback";
  /** Hash of the inputs, so an unchanged page is not sent again. */
  hash: string;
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
