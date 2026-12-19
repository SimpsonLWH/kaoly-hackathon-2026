import { describe, it, expect } from "vitest";
import { MemoryStore } from "./memory";

describe("MemoryStore", () => {
  it("setIfAbsent only wins once, even under concurrent calls", async () => {
    const s = new MemoryStore();
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => s.setIfAbsent("k", i)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await s.get<number>("k")).toBe(0);
  });
  it("push and range use inclusive Redis semantics", async () => {
    const s = new MemoryStore();
    for (const v of [1, 2, 3, 4]) await s.push("l", v);
    expect(await s.range<number>("l", 0, -1)).toEqual([1, 2, 3, 4]);
    expect(await s.range<number>("l", -2, -1)).toEqual([3, 4]);
    expect(await s.range<number>("l", 1, 1)).toEqual([2]);
    expect(await s.range<number>("missing", 0, -1)).toEqual([]);
  });
  it("incrBy counts from zero", async () => {
    const s = new MemoryStore();
    expect(await s.incrBy("c", 150)).toBe(150);
    expect(await s.incrBy("c", 50)).toBe(200);
  });
  it("returns copies, not shared references", async () => {
    const s = new MemoryStore();
    const v = { a: 1 };
    await s.set("o", v);
    v.a = 2;
    expect(await s.get<{ a: number }>("o")).toEqual({ a: 1 });
  });
});
