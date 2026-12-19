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

describe("reset hires: the Parts hire chain", () => {
  it("clears the Parts handoff and its booking, keeps Tom's, and a fresh hire hands off and books again", async () => {
    const { hireParts } = await import("@/lib/parts/hire");
    const { consumePending } = await import("@/lib/dispatch/consume");
    const { loadTables } = await import("@/lib/parts/runtime");
    const { K: DK, emitHandoff } = await import("@/lib/dispatch/events");
    const s = new MemoryStore();
    const t = loadTables();
    const now = "2026-12-19T10:00:00.000Z";

    // Tom's own handoff and booking, which must survive.
    await emitHandoff(s, {
      id: "ho_tom_1", from: "emp_tom_01", to: "emp_dispatch_01", correlation_id: "c", kind: "accepted_job",
      payload: {}, created_at: now, consumed_at: null, session_id: null,
    } as never);
    await s.push(DK.calendarList, { id: "cal_ho_tom_1", created_from_handoff: "ho_tom_1" });
    await s.set(DK.calendar("cal_ho_tom_1"), { id: "cal_ho_tom_1" });

    const first = await hireParts(s, { tables: t, now, session_id: null });
    const booked = await consumePending(s, t, now);
    const partsId = first.handoff!.id;
    expect(booked.some((b) => b.handoff_id === partsId)).toBe(true);

    const r = await resetHires(memoryKV(s));
    expect(r.handoffs_removed).toBe(1);
    expect(await s.get(DK.handoff(partsId))).toBeNull();
    expect(await s.get(DK.handoffClaim(partsId))).toBeNull();
    expect(await s.get(DK.calendar(`cal_${partsId}`))).toBeNull();
    expect(await s.range(DK.handoffQueue("emp_dispatch_01"), 0, -1)).toContain("ho_tom_1");
    expect(await s.range(DK.handoffQueue("emp_dispatch_01"), 0, -1)).not.toContain(partsId);
    const cal = await s.range<{ created_from_handoff: string }>(DK.calendarList, 0, -1);
    expect(cal.map((c) => c.created_from_handoff)).toEqual(["ho_tom_1"]);
    expect(await s.get(DK.calendar("cal_ho_tom_1"))).toEqual({ id: "cal_ho_tom_1" });
    const feed = await s.range<{ id: string }>(K.feedPublic, 0, -1);
    expect(feed.filter((e) => e.id.includes(partsId))).toEqual([]);

    // A fresh hire runs the whole chain again.
    const again = await hireParts(s, { tables: t, now, session_id: null });
    expect(again.created).toBe(true);
    expect(again.handoff?.id).toBe(partsId);
    const rebooked = await consumePending(s, t, now);
    const mine = rebooked.find((b) => b.handoff_id === partsId);
    expect(mine?.consumed).toBe(true);
    const ids = (await s.range<{ id: string }>(K.feedPublic, 0, -1)).map((e) => e.id);
    expect(ids).toContain(`evt_${partsId}`);
    expect(ids).toContain(`evt_dispatch_${partsId}`);
    console.log("rebook outcome:", mine?.outcome);
  });
});
