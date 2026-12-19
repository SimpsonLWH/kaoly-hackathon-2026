// GET /api/parts: jobs awaiting parts in the planned export, joined to stock, with sources.
import { NextResponse } from "next/server";
import { summarize } from "@/lib/parts/match";
import { loadTables } from "@/lib/parts/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  const t = loadTables();
  const s = summarize(t.planned, t);
  return NextResponse.json({
    ...s,
    matches: s.matches.map((m) => ({
      planif_id: m.job.planif_id,
      date: m.job.date,
      slot: m.job.slot,
      agence: m.job.agence,
      technician_id: m.job.technician_id,
      priority: m.job.priority,
      part_ref: m.job.part_ref,
      part_label: m.part_label,
      status: m.status,
      label: m.label,
      warehouse_qty: m.warehouse_qty,
      demand_before: m.demand_before,
      van_qty: m.van_qty,
      other_branch_qty: m.other_branch_qty,
      sources: m.sources,
    })),
  });
}
