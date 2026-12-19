import { describe, expect, it } from "vitest";
import path from "node:path";
import type { CalendarRecord, FeedEvent, Handoff } from "../../contract";
import { memStore } from "./memStore";
import { hireParts } from "../hire";
import { consumeHandoff, consumePending, realDay } from "../../dispatch/consume";
import { buildCalendar, checkAvailability, findDoubleBookings } from "../../dispatch/availability";
import { emitHandoff, K, DISPATCH_ID, TOM_ID } from "../../dispatch/events";

process.env.KAOLY_DATA_DIR ??= path.resolve(__dirname, "../../../../data");
const { loadTables } = await import("../data");
const t = loadTables();
const NOW = "2026-12-19T10:00:00.000Z";

describe("hire emp_parts_01", () => {
  it("double hire is idempotent (sequential and concurrent)", async () => {
    const store = memStore();
    const [a, b] = await Promise.all([hireParts(store, { tables: t, now: NOW }), hireParts(store, { tables: t, now: NOW })]);
    const c = await hireParts(store, { tables: t, now: "2026-12-19T11:00:00.000Z" });
    expect([a.created, b.created].filter(Boolean)).toHaveLength(1);
    expect(c.created).toBe(false);
    expect(c.hire.ts).toBe(NOW);
    expect(await store.range(K.hires, 0, -1)).toHaveLength(1);
    const feed = await store.range<FeedEvent>(K.feedPublic, 0, -1);
    expect(feed.filter((e) => e.kind === "hired")).toHaveLength(1);
    expect(feed.filter((e) => e.kind === "handoff")).toHaveLength(1);
    expect(await store.range(K.handoffQueue(DISPATCH_ID), 0, -1)).toHaveLength(1);
    const hire = (a.created ? a : b).hire;
    expect(hire.trigger.evidence).toMatchObject({ count: 43, in_building: 15 });
    expect(feed.every((e) => typeof e.simulated === "boolean" && e.mode)).toBe(true);
  });

  it("separate sessions get separate hires", async () => {
    const store = memStore();
    const a = await hireParts(store, { tables: t, now: NOW, session_id: "s1" });
    const b = await hireParts(store, { tables: t, now: NOW, session_id: "s2" });
    expect(a.created && b.created).toBe(true);
  });
});

describe("dispatch consumes handoffs once", () => {
  it("stock_candidate handoff -> one sandbox CalendarRecord, consumed once", async () => {
    const store = memStore();
    const { handoff } = await hireParts(store, { tables: t, now: NOW });
    const first = await consumePending(store, t, NOW);
    const second = await consumePending(store, t, NOW);
    const third = await consumeHandoff(store, handoff!.id, t, NOW);
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(0);
    expect(third.outcome).toBe("already_consumed");
    const cal = await store.range<CalendarRecord>(K.calendarList, 0, -1);
    expect(cal).toHaveLength(1);
    expect(cal[0]).toMatchObject({ simulated: true, mode: "sandbox", created_from_handoff: handoff!.id });
    const h = await store.get<Handoff>(K.handoff(handoff!.id));
    expect(h!.consumed_at).toBe(NOW);
    expect(h!.result_event_id).toBe(first[0].event!.id);
    expect(first[0].event).toMatchObject({ actor: DISPATCH_ID, simulated: true, mode: "sandbox" });
  });

  it("concurrent consumers: exactly one wins", async () => {
    const store = memStore();
    const { handoff } = await hireParts(store, { tables: t, now: NOW });
    const rs = await Promise.all([1, 2, 3].map(() => consumeHandoff(store, handoff!.id, t, NOW)));
    expect(rs.filter((r) => r.consumed)).toHaveLength(1);
    expect(await store.range(K.calendarList, 0, -1)).toHaveLength(1);
  });

  it("accepted_job from Tom avoids roster gaps and double bookings", async () => {
    const store = memStore();
    const mk = (id: string): Handoff => ({
      id, from: TOM_ID, to: DISPATCH_ID, correlation_id: `case-${id}`, kind: "accepted_job",
      payload: { job_ref: `Q-${id}`, branch: "paris" }, created_at: NOW, consumed_at: null, session_id: "s1",
    });
    await emitHandoff(store, mk("a"));
    await emitHandoff(store, mk("b"));
    await emitHandoff(store, mk("a")); // duplicate emit is a no-op
    const rs = await consumePending(store, t, NOW);
    expect(rs).toHaveLength(2);
    const [r1, r2] = rs.map((r) => r.record!);
    expect(`${r1.technician_id}|${r1.date}|${r1.slot}`).not.toBe(`${r2.technician_id}|${r2.date}|${r2.slot}`);
    const cal = buildCalendar(t.planned, t.roster);
    for (const r of [r1, r2]) expect(checkAvailability(cal, r.technician_id, r.planning_date!, r.slot).available).toBe(true);
    // The stored day is a real upcoming working day, the same weekday as the planning day it was checked against.
    for (const r of [r1, r2]) {
      expect(r.date).toBe(realDay(r.planning_date!, NOW));
      expect(r.date > NOW.slice(0, 10)).toBe(true);
      expect(new Date(`${r.date}T12:00:00Z`).getUTCDay()).toBe(new Date(`${r.planning_date}T12:00:00Z`).getUTCDay());
    }
  });

  it("unresolved stock blocker -> note event, no booking", async () => {
    const store = memStore();
    await emitHandoff(store, {
      id: "ho_x", from: "emp_parts_01", to: DISPATCH_ID, correlation_id: "c", kind: "stock_candidate",
      payload: { resolved: false, status: "no_stock_found" }, created_at: NOW, consumed_at: null, session_id: null,
    });
    const [r] = await consumePending(store, t, NOW);
    expect(r.outcome).toBe("unresolved");
    expect(r.event!.kind).toBe("note");
    expect(await store.range(K.calendarList, 0, -1)).toHaveLength(0);
  });
});

describe("planned export checks", () => {
  it("finds double bookings with row citations", () => {
    const d = findDoubleBookings(buildCalendar(t.planned, t.roster));
    expect(d.length).toBe(20);
    expect(d.reduce((n, x) => n + x.planif_ids.length, 0)).toBe(42);
  });
});

describe("realDay", () => {
  it("maps a past planning day to the next same weekday after today", () => {
    expect(realDay("2026-12-01", "2026-12-19T10:00:00Z")).toBe("2026-12-22"); // Tue -> next Tue
    expect(realDay("2026-12-04", "2026-12-17T10:00:00Z")).toBe("2026-12-18"); // Fri, tomorrow
    expect(realDay("2026-12-03", "2026-12-17T10:00:00Z")).toBe("2026-12-24"); // Thu today -> next Thu
  });
  it("keeps a future day and an unreadable one as they are", () => {
    expect(realDay("2027-01-05", "2026-12-19T10:00:00Z")).toBe("2027-01-05");
    expect(realDay("bad", "2026-12-19T10:00:00Z")).toBe("bad");
  });
});
