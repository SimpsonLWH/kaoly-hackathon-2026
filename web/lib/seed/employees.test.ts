import { describe, it, expect } from "vitest";
import path from "node:path";
import { MemoryStore } from "../store/memory";
import { listEmployees, patchEmployee, seedRoster } from "./employees";

process.env.KAOLY_INDEX_DIR = path.resolve(__dirname, "../../data/index");
const { loadIndex } = await import("../data/index");

describe("seed roster", () => {
  const staff = loadIndex("staff");
  it("has the 4 AI employees with parts not hired", () => {
    const r = seedRoster(staff);
    expect(r.filter((e) => e.kind === "ai").map((e) => e.id)).toEqual(["emp_tom_01", "emp_billing_01", "emp_dispatch_01", "emp_parts_01"]);
    expect(r.find((e) => e.id === "emp_parts_01")!.status).toBe("not_hired");
  });
  it("has unique ids, both branches, no leavers, no emails", () => {
    const r = seedRoster(staff);
    expect(new Set(r.map((e) => e.id)).size).toBe(r.length);
    expect(r.some((e) => e.branch === "lyon")).toBe(true);
    expect(r.every((e) => !e.email)).toBe(true);
    const leavers = staff.filter((s) => s.end && s.end <= "2026-12-01").length;
    expect(r.filter((e) => e.kind === "human").length).toBe(staff.length - leavers);
  });
  it("applies store overrides", async () => {
    const s = new MemoryStore();
    await patchEmployee(s, "emp_parts_01", { status: "active", hired_at: "2026-12-19T10:00:00Z" });
    const e = (await listEmployees(s, staff)).find((x) => x.id === "emp_parts_01")!;
    expect(e.status).toBe("active");
  });
});
