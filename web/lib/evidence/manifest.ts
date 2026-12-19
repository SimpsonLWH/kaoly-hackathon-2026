// Read access to the committed evidence manifest. Safe for route handlers (no fs, no raw data).
import manifestJson from "../../data/evidence/manifest.json";
import type { EvidenceFact, EvidenceManifest } from "./types";

export const MANIFEST_VERSION = 1;

export function getManifest(): EvidenceManifest {
  return manifestJson as unknown as EvidenceManifest;
}

export function getFact(id: string): EvidenceFact | undefined {
  return getManifest().facts.find((f) => f.id === id);
}
