import { expect, it } from "vitest";
import { CASES } from "../../../../../ui/src/court-cases";
import { applyStage, CASE_STEPS, EMPTY } from "./stage";

it("has one launchable flow per piece, in order", () => {
  expect(CASES.map((c) => c.n)).toEqual([1, 2, 3, 4, 5]);
  for (const c of CASES) {
    expect(c.page).toMatch(/^\//);
    expect(c.steps[0]?.label).toBeTruthy();
    expect(CASE_STEPS[c.n], `steps in case ${c.n}`).toBe(c.steps.length);
  }
});

it("keeps revealed pieces, clamps at the last step and retries without advancing", () => {
  const start = applyStage({ ...EMPTY, piece: 5 }, "case", 10, { n: 3 });
  expect(start).toMatchObject({ piece: 5, demo: 3, step: 0, at: 10, mode: "live" });
  const last = applyStage(applyStage(start, "step", 11), "step", 12);
  expect(applyStage(last, "again", 13)).toMatchObject({ step: 1, at: 13, rev: 4 });
  for (const action of ["next", "lapse", "hire"] as const)
    expect(applyStage(last, action, 14)).toMatchObject({ demo: 0, step: 0, mode: "scene" });
  expect(applyStage(last, "case", 15, { n: 2.5 })).toEqual(last);
  expect(applyStage(EMPTY, "step", 16)).toEqual(EMPTY);
});

it("opens only app paths, leaving the flow but keeping revealed pieces", () => {
  const start = { ...EMPTY, piece: 4, demo: 2, step: 1, op: "approve" as const };
  for (const path of [null, 42, "", "home", "//example.org", "/\\example.org", "/" + "a".repeat(120)])
    expect(applyStage(start, "open", 10, { path })).toEqual(start);
  expect(applyStage(start, "open", 11, { path: "/present?panel=cost" })).toMatchObject({
    mode: "live", piece: 4, demo: 0, step: 0, url: "/present?panel=cost", op: "", rev: 1,
  });
});

it("timestamps commands, trims and bounds prompts, and clears them on reset", () => {
  const live = applyStage(EMPTY, "open", 1, { path: "/home" });
  for (const op of ["back", "reload", "approve"] as const)
    expect(applyStage(live, op, 2)).toEqual({ ...live, op, opAt: 2, rev: 2 });
  for (const text of [undefined, 42, "  "])
    expect(applyStage(live, "prompt", 3, { text })).toEqual(live);
  const prompt = applyStage(live, "prompt", 4, { text: "  " + "x".repeat(501) });
  expect(prompt).toEqual({ ...live, op: "prompt", opAt: 4, text: "x".repeat(500), rev: 2 });
  expect(applyStage(prompt, "reset", 5)).toEqual({ ...EMPTY, rev: 3 });
});
