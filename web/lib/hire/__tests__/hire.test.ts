import { describe, expect, it } from "vitest";
import { memStore } from "../../parts/__tests__/memStore";
import { loadIndex } from "../../data";
import { listEmployees } from "../../seed";
import { castVote, chokePoints, closeVote, expiringContracts, hireFromEvidence, nextRenewal, tally, winnerOf } from "..";

const points = chokePoints(loadIndex("contracts"));
const now = "2026-12-19T15:00:00.000Z";

describe("choke points", () => {
  it("computes the three headlines from data", () => {
    expect(points.map((p) => p.key)).toEqual(["parts", "warranty", "renewals"]);
    expect(points[0].headline).toBe("43 jobs stuck waiting for parts (15 have the part in the building)");
    expect(points[1].headline).toBe("135 parts fitted under warranty were never claimed (€32,990 credit)");
    expect(points[2].numbers.expiring_contracts).toBe(expiringContracts(loadIndex("contracts")).count);
  });
  it("finds the next renewal after the as-of date", () => {
    expect(nextRenewal({ start: "2023-10-01", last_renewal: "2026-10-01" })).toBe("2027-10-01");
    expect(nextRenewal({ start: "2021-01-01", last_renewal: null as unknown as string })).toBe("2027-01-01");
  });
});

describe("vote", () => {
  it("counts one vote per session", async () => {
    const s = memStore();
    expect((await castVote(s, "sid-a", "renewals")).counted).toBe(true);
    expect((await castVote(s, "sid-a", "parts")).counted).toBe(false);
    await castVote(s, "sid-b", "warranty");
    await castVote(s, "sid-c", "renewals");
    expect(await tally(s)).toEqual({ parts: 0, warranty: 1, renewals: 2 });
    expect(winnerOf(await tally(s))).toBe("renewals");
  });

  it("hires a non-parts winner with a new id once and lists them", async () => {
    const s = memStore();
    await castVote(s, "sid-a", "warranty");
    const r = await closeVote(s, points, { now });
    expect(r.created).toBe(true);
    expect(r.closed.spec?.employee_id).toBe("emp_warranty_01");
    expect(r.closed.spec?.why).toContain("never claimed");
    expect((await closeVote(s, points, { now })).created).toBe(false);
    const emps = await listEmployees(s, loadIndex("staff"));
    const hired = emps.find((e) => e.id === "emp_warranty_01");
    expect(hired?.status).toBe("active");
    const feed = await s.range<{ kind: string; actor: string }>("feed:public", 0, -1);
    expect(feed.filter((e) => e.kind === "hired" && e.actor === "emp_warranty_01")).toHaveLength(1);
  });

  it("routes a parts winner through the parts hire", async () => {
    const s = memStore();
    let calls = 0;
    const r = await hireFromEvidence(s, points[0], { now, hireParts: async () => void calls++ });
    expect(r.spec.employee_id).toBe("emp_parts_01");
    await hireFromEvidence(s, points[0], { now, hireParts: async () => void calls++ });
    expect(calls).toBe(1);
  });
});
