import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/store/memory";
import { K } from "@/lib/store/keys";
import { readApprovals, readFeed } from "@/lib/store/events";
import { listEmployees } from "@/lib/seed";
import { loadIndex } from "@/lib/data";
import { memoryKV, resetHires } from "@/app/api/court/reset-hires/reset";
import { approvePlan, bottlenecks, getDoc, hireForBottleneck, keyFromRole } from "../service";
import { docPdf } from "../pdf";

const now = "2026-12-19T15:00:00.000Z";
const noParts = { hireParts: async () => { throw new Error("not parts"); } };

describe("ask about bottlenecks", () => {
  it("returns three cards with the canonical numbers", async () => {
    const s = new MemoryStore();
    const b = await bottlenecks(s);
    expect(b.map((x) => [x.key, x.number])).toEqual([
      ["parts", "43 jobs"], ["warranty", "€32,990"], ["renewals", "81 contracts"],
    ]);
    expect(b[1].line).toContain("135 of 193 parts");
    expect(b[2].line).toContain("€107,990 a year");
    expect(b.every((x) => !x.hired && x.doc_id === null)).toBe(true);
  });

  it("maps spoken roles to keys", () => {
    expect(keyFromRole("Warranty claims assistant")).toBe("warranty");
    expect(keyFromRole("the renewals one")).toBe("renewals");
    expect(keyFromRole("parts")).toBe("parts");
    expect(keyFromRole("a cook")).toBeNull();
  });
});

describe("overlap guard", () => {
  it("never offers a gap an active AI employee covers", async () => {
    const { withoutOverlap, chokePoints } = await import("@/lib/hire/evidence");
    const pts = chokePoints(loadIndex("contracts"));
    expect(pts.map((p) => p.key)).not.toContain("collections");
    expect(withoutOverlap(pts, ["emp_tom_01", "emp_billing_01", "emp_dispatch_01"]).map((p) => p.key)).toEqual(["parts", "warranty", "renewals"]);
    expect(withoutOverlap(pts, ["emp_billing_01"]).length).toBe(3);
  });
});

describe("hire for a bottleneck", () => {
  it("hires once, writes the first doc, an approval and feed events; approve is idempotent; reset clears it", async () => {
    const s = new MemoryStore();
    const r = await hireForBottleneck(s, "warranty", noParts, now);
    expect(r.hired).toBe(true);
    expect(r.doc.title).toBe("Warranty claims to file now");
    expect(r.doc.table.rows).toHaveLength(16);
    expect(r.doc.drafts.map((d) => d.lang)).toEqual(["fr"]);
    expect(JSON.stringify(r.doc)).not.toMatch(/CLI-|411LY/);
    expect((await listEmployees(s, loadIndex("staff"))).find((e) => e.id === "emp_warranty_01")?.status).toBe("active");

    const again = await hireForBottleneck(s, "warranty", noParts, now);
    expect(again.hired).toBe(false);
    expect(again.already_on_team).toBe(true);
    expect((await bottlenecks(s))[1]).toMatchObject({ hired: true, doc_id: "wd_warranty_claims" });

    const feed = await readFeed(s, null);
    expect(feed.map((e) => e.label)).toContain("New hire: Warranty claims assistant · 135 parts fitted under warranty were never claimed (€32,990 credit)");
    expect(feed.filter((e) => e.id === "evt_doc_wd_warranty_claims")).toHaveLength(1);
    const approvals = await readApprovals(s, null);
    expect(approvals).toHaveLength(1);
    expect(approvals[0]).toMatchObject({ kind: "plan", state: "pending", title: "Review the plan: Warranty claims to file now" });
    expect(approvals[0].on_approve).toBe("On approve: the plan is marked approved. No messages are sent.");

    expect((await approvePlan(s, approvals[0].id, "approve"))?.state).toBe("approved");
    expect((await approvePlan(s, approvals[0].id, "approve"))?.state).toBe("approved");
    expect((await getDoc(s, "wd_warranty_claims"))?.state).toBe("approved");
    expect(docPdf((await getDoc(s, "wd_warranty_claims"))!).length).toBeGreaterThan(1000);

    await resetHires(memoryKV(s));
    expect(await s.get("askdoc:wd_warranty_claims")).toBeNull();
    expect(await s.get(K.approval("apr_wd_warranty_claims"))).toBeNull();
    expect(await s.range(K.approvals, 0, -1)).toEqual([]);
    expect(await readFeed(s, null)).toEqual([]);
    expect((await listEmployees(s, loadIndex("staff"))).find((e) => e.id === "emp_warranty_01")).toBeUndefined();
    const fresh = await hireForBottleneck(s, "warranty", noParts, now);
    expect(fresh.hired).toBe(true);
  });

  it("renewals doc lists the 81 contracts with one letter", async () => {
    const s = new MemoryStore();
    const r = await hireForBottleneck(s, "renewals", noParts, now);
    expect(r.doc.table.rows).toHaveLength(81);
    expect(r.doc.drafts).toHaveLength(1);
  });

  it("parts runs its own hire and adds the pickup list of 15 jobs", async () => {
    const s = new MemoryStore();
    let ran = 0;
    const r = await hireForBottleneck(s, "parts", { hireParts: async () => { ran++; } }, now);
    expect(ran).toBe(1);
    expect(r.doc.title).toBe("Parts pickup list");
    expect(r.doc.table.rows).toHaveLength(15);
  });
});
