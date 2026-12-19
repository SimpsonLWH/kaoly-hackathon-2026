import { NextResponse } from "next/server";
import { getManifest } from "../../../lib/evidence/manifest";

// GET /api/evidence: the versioned evidence manifest (aggregates and row keys only, no raw text).
export async function GET() {
  return NextResponse.json(getManifest(), { headers: { "cache-control": "public, max-age=300" } });
}
