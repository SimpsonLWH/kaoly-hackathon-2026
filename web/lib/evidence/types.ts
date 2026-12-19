// Evidence manifest types. Local to the evidence area; SourceRef comes from the shared contract.
import type { SourceRef } from "../contract";

export type EvidenceUnit = "days" | "count" | "eur_cents" | "ratio";
export type EvidenceStatus = "reproduced" | "reproduced_with_difference" | "not_reproduced";

export interface EvidenceSource {
  file: string; // path under data/
  columns: string[]; // columns read
  keys?: string[]; // row keys when the fact is a small set of rows
}

export interface EvidenceFact {
  id: string;
  title: string;
  /** Unrounded value. Money is integer cents. */
  value: number;
  unit: EvidenceUnit;
  vat_basis?: "HT" | "TTC";
  /** Exact decimal value when cents rounding was needed (e.g. scenario percentages). */
  exact?: string;
  /** Extra derived numbers shown beside the headline (all unrounded, cents where money). */
  details: Record<string, number | string | boolean | null>;
  sources: EvidenceSource[];
  /** Filter and join, in plain words. */
  method: string;
  snapshot_date: string; // export date of the raw data
  as_of?: string; // date used for "age" calculations, when different from snapshot
  sample_size: number;
  caveat: string;
  /** What the brief claims, for side-by-side comparison. */
  claimed: { value: number; unit: EvidenceUnit; text: string };
  status: EvidenceStatus;
  status_note: string;
  /** Safe citations: file + row key only, never raw message text or contact data. */
  citations: SourceRef[];
}

export interface EvidenceManifest {
  version: number;
  data_snapshot: string;
  as_of: string;
  generator: string;
  facts: EvidenceFact[];
}
