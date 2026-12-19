// Every event written in sandbox or historical_replay mode must say simulated: true.
// Runs the demo paths (Tom, Dispatch, Parts hire, billing, replay) on one store and checks every pushed record.
import { describe, expect, it } from "vitest";
import path from "node:path";
import type { Mode, Store } from "../contract";
import { memoryStore } from "../tom/memoryStore";
import { loadTomData } from "../tom/data";
import { accept, approve, intakeBakery } from "../tom/machine";
import { runReplayBatch } from "../tom/replay";
import { consumePending } from "../dispatch/consume";
import { hireParts } from "../parts/hire";
import { getBillingAnalysis } from "../billing/load";
import { approve as billingApprove } from "../billing/service";

process.env.KAOLY_DATA_DIR ??= path.resolve(__dirname, "../../../data");
const { loadTables } = await import("../parts/data");

type Labelled = { mode: Mode; simulated: boolean; kind?: string; label?: string };

function recording(base: Store): { store: Store; pushed: unknown[] } {
  const pushed: unknown[] = [];
  return {
    pushed,
    store: { ...base, push: async (list, value) => { pushed.push(value); return base.push(list, value); } } as Store,
  };
}

describe("simulated labels", () => {
  it("every event with mode sandbox or historical_replay has simulated: true", async () => {
    const { store, pushed } = recording(memoryStore());
    let t = Date.parse("2026-12-19T10:00:00Z");
    const now = () => new Date((t += 1000));
    const deps = { store, data: loadTomData(), now };
    const r = await intakeBakery(deps, "sess_labels");
    if (!r.ok) throw new Error("intake failed");
    await approve(deps, r.view.case.id);
    await accept(deps, r.view.case.id, { via: "button" });
    const tables = loadTables();
    await hireParts(store, { tables, now: "2026-12-19T10:05:00.000Z", session_id: "sess_labels" });
    await consumePending(store, tables, "2026-12-19T10:06:00.000Z");
    const a = getBillingAnalysis();
    await billingApprove(store, a, a.candidates[0].id, { session_id: "sess_labels" });
    await billingApprove(store, a, a.overdue[0].id, { session_id: "sess_labels" });
    await runReplayBatch(store, loadTomData().quotes, { batchSize: 50, now });

    const events = pushed.filter((v): v is Labelled => !!v && typeof v === "object" && "mode" in v && "simulated" in v);
    const modes = new Set(events.map((e) => e.mode));
    expect(modes.has("sandbox")).toBe(true);
    const wrong = events.filter((e) => (e.mode === "sandbox" || e.mode === "historical_replay") && e.simulated !== true);
    expect(wrong.map((e) => `${e.kind}: ${e.label}`)).toEqual([]);
    // The demo-button accept and the Tom -> Dispatch handoff are among them.
    expect(events.some((e) => e.kind === "accepted" && e.mode === "sandbox")).toBe(true);
    expect(events.some((e) => e.kind === "handoff" && e.mode === "sandbox")).toBe(true);
  });
});
