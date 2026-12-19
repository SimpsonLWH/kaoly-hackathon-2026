import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/store/memory";
import { PIECES } from "../../../../../ui/src/court-pieces";
import { applyStage, EMPTY, readStage, validCode, writeStage, ACCEPTED } from "./stage";

const DOCS = resolve(__dirname, "../../../../../data/context-en/documents");
const FILES = { procedure: "procedure_sauvegarde_2026-10.md", codir: "cr_codir_2026-11-19.md" } as const;
const lines = (doc: keyof typeof FILES) => readFileSync(resolve(DOCS, FILES[doc]), "utf8").split("\n");

describe("court pieces", () => {
  it("quotes each memo word for word at the line it names", () => {
    for (const p of PIECES)
      for (const q of p.quotes) {
        const l = lines(q.doc);
        const near = `${l[q.line - 1]} ${l[q.line] ?? ""}`.replace(/\*\*/g, "");
        expect(near, `${p.n}: ${q.text}`).toContain(q.text);
      }
  });
  it("has five pieces in order", () => {
    expect(PIECES.map((p) => p.n)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("stage state", () => {
  it("steps through the pieces to the accepted plan and stops there", () => {
    let s = EMPTY;
    for (let i = 0; i < 10; i++) s = applyStage(s, "next", 1);
    expect(s.piece).toBe(ACCEPTED);
  });
  it("reset clears only the stage, keeps counting revisions", async () => {
    const store = new MemoryStore();
    await writeStage(store, "1234", "next");
    await writeStage(store, "1234", "toggle");
    const s = await writeStage(store, "1234", "reset");
    expect(s).toMatchObject({ piece: 0, mode: "scene", lapse: 0, hire: 0 });
    expect(s.rev).toBe(3);
    expect((await readStage(store, "9999")).rev).toBe(0);
  });
  it("needs a four digit code", () => {
    expect(validCode("1234")).toBe(true);
    expect(validCode("12a4")).toBe(false);
    expect(validCode(undefined)).toBe(false);
  });
});
