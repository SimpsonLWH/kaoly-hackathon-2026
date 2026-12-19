import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/store/memory";
import { K } from "@/lib/store/keys";
import { memoryKV, resetHires } from "./reset";

describe("reset hires", () => {
  it("removes only hire keys and hire events", async () => {
    const s = new MemoryStore();
    await s.set("hire:sid1:emp_parts_01", { type: "hire" });
    await s.set("hire:spec:emp_parts_01", { x: 1 });
    await s.set("hirevote:closed", { winner: "parts" });
    await s.incrBy("hirevote:count:parts", 3);
    await s.set("hire:employees", { emp_x_01: { id: "emp_x_01" } });
    await s.push(K.hires, { type: "hire" });
    await s.set(K.once("feed:evt_hire_emp_parts_01_sid1"), { at: "t" });
    await s.push("feed:session:sid1", { id: "evt_hire_emp_parts_01_sid1", kind: "hired", actor: "emp_parts_01" });
    await s.push("feed:session:sid1", { id: "evt_ho", kind: "handoff", actor: "emp_parts_01" });
    await s.push(K.feedPublic, { id: "evt_hire_emp_x_01", kind: "hired", actor: "emp_x_01" });
    await s.push(K.feedPublic, { id: "evt_q", kind: "approved", actor: "emp_tom_01" });
    await s.set(K.employeeOverrides, { emp_parts_01: { status: "active", hired_at: "t", origin_story: "s" }, emp_tom_01: { status: "paused" } });
    await s.set("approval:a1", { id: "a1" });
    await s.push(K.ledger, { id: "l1" });
    await s.set("handoff:ho1", { id: "ho1" });

    const r = await resetHires(memoryKV(s));
    expect(r.feed_events_removed).toBe(2);
    for (const k of ["hire:sid1:emp_parts_01", "hire:spec:emp_parts_01", "hirevote:closed", "hirevote:count:parts", "hire:employees", K.once("feed:evt_hire_emp_parts_01_sid1")])
      expect(await s.get(k)).toBeNull();
    expect(await s.range(K.hires, 0, -1)).toEqual([]);
    expect((await s.range<{ id: string }>("feed:session:sid1", 0, -1)).map((e) => e.id)).toEqual(["evt_ho"]);
    expect((await s.range<{ id: string }>(K.feedPublic, 0, -1)).map((e) => e.id)).toEqual(["evt_q"]);
    expect(await s.get(K.employeeOverrides)).toEqual({ emp_tom_01: { status: "paused" } });
    expect(await s.get("approval:a1")).toEqual({ id: "a1" });
    expect(await s.range(K.ledger, 0, -1)).toHaveLength(1);
    expect(await s.get("handoff:ho1")).toEqual({ id: "ho1" });
  });
});
