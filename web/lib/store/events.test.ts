import { describe, it, expect } from "vitest";
import { MemoryStore } from "./memory";
import { addApproval, appendFeed, decideApproval, readApprovals, readCounters, readFeed, recordLedger } from "./events";
import type { ApprovalItem, FeedEvent } from "../contract";

const ev = (id: string, ts: string, session_id: string | null): FeedEvent => ({
  id, ts, actor: "emp_tom_01", to: [], kind: "note", label: id, ref: {}, simulated: true,
  mode: "sandbox", correlation_id: "c1", session_id,
});
const appr = (id: string, session_id: string | null): ApprovalItem => ({
  id, kind: "quote", title: "t", owner: "emp_tom_01", amount_cents: 100, evidence: [], on_approve: "x",
  state: "pending", session_id, ref: {},
});

describe("feed", () => {
  it("dedupes by id and scopes by session", async () => {
    const s = new MemoryStore();
    expect(await appendFeed(s, ev("a", "2026-12-19T10:00:00Z", null))).toBe(true);
    expect(await appendFeed(s, ev("a", "2026-12-19T10:00:00Z", null))).toBe(false);
    await appendFeed(s, ev("b", "2026-12-19T11:00:00Z", "sid-1111111111111111"));
    await appendFeed(s, ev("c", "2026-12-19T12:00:00Z", "sid-2222222222222222"));
    const f = await readFeed(s, "sid-1111111111111111");
    expect(f.map((e) => e.id)).toEqual(["b", "a"]);
    expect((await readFeed(s, null)).map((e) => e.id)).toEqual(["a"]);
  });
});

describe("approvals", () => {
  it("decides once and respects session ownership", async () => {
    const s = new MemoryStore();
    await addApproval(s, appr("q1", "sid-1111111111111111"));
    expect(await decideApproval(s, "q1", "approved", "sid-2222222222222222")).toBeNull();
    const [a, b] = await Promise.all([
      decideApproval(s, "q1", "approved", "sid-1111111111111111"),
      decideApproval(s, "q1", "rejected", "sid-1111111111111111"),
    ]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect((await readApprovals(s, "sid-1111111111111111"))[0].state).not.toBe("pending");
    expect(await readApprovals(s, "sid-2222222222222222")).toEqual([]);
  });
});

describe("ledger", () => {
  it("counts each idempotency key once", async () => {
    const s = new MemoryStore();
    const le = { id: "l1", idempotency_key: "k1", category: "pipeline" as const, amount_cents: 824209, label: "DV26-01439", ts: "t", session_id: "sid-1111111111111111" };
    await recordLedger(s, le);
    await recordLedger(s, { ...le, id: "l2" });
    const c = await readCounters(s, "sid-1111111111111111");
    expect(c.all.pipeline).toBe(824209);
    expect(c.session?.pipeline).toBe(824209);
  });
});
