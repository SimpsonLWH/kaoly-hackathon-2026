import { describe, expect, it } from "vitest";
import { loadTomData } from "@/lib/tom/data";
import { memoryStore } from "@/lib/tom/memoryStore";
import { intakeWaitingQuote } from "@/lib/tom/machine";
import { caseInput, findWaiting, waitingQuotes } from "./waiting";

describe("quotes drafted and never sent", () => {
  it("matches the quote file: 34 rows, €527,644.71, showcase first", () => {
    const w = waitingQuotes();
    expect(w.count).toBe(34);
    expect(w.total_cents).toBe(52_764_471);
    expect(w.quotes[0]).toMatchObject({ id: "DV26-01439", value_cents: 824_209, requested: "2026-10-02", showcase: true, age_days: 78 });
  });

  it("Tom works the showcase row through his usual steps, once per visitor", async () => {
    const deps = { store: memoryStore(), data: loadTomData() };
    const input = caseInput(findWaiting("DV26-01439")!);
    expect(input.machineHint).toBe("Armoire réfrigérée");
    const r = await intakeWaitingQuote(deps, "sess_wait", input);
    if (!r.ok) throw new Error(r.error);
    const kinds = r.view.events.map((e) => e.kind);
    expect(kinds).toContain("data_consulted");
    expect(r.view.quote.state).toBe("ready_for_review");
    expect(r.view.quote.value_cents).toBe(824_209);
    expect(r.view.quote.lines).toEqual([expect.objectContaining({ unit_cents: 824_209, qty: 1, source_label: "Original draft, 2 Oct 2026" })]);
    expect(r.view.approval?.title).toBe("Send this 78-day-old quote: €8,242.09");
    const again = await intakeWaitingQuote(deps, "sess_wait", input);
    expect(again.ok && again.view.case.id).toBe(r.view.case.id);
  });
});
