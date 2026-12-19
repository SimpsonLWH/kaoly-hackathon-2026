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
  const start = applyStage({ ...EMPTY, piece: 5 }, "case", 10, 3);
  expect(start).toMatchObject({ piece: 5, demo: 3, step: 0, at: 10, mode: "live" });
  const last = applyStage(applyStage(start, "step", 11), "step", 12);
  expect(applyStage(last, "again", 13)).toMatchObject({ step: 1, at: 13, rev: 4 });
  for (const action of ["next", "lapse", "hire"] as const)
    expect(applyStage(last, action, 14)).toMatchObject({ demo: 0, step: 0, mode: "scene" });
  expect(applyStage(last, "case", 15, 2.5)).toEqual(last);
  expect(applyStage(EMPTY, "step", 16)).toEqual(EMPTY);
});
