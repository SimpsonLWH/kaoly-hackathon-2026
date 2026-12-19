import { describe, it, expect } from "vitest";
import { parseCsv, eurosToCents, normDate, durationToMin, branchFromSite } from "./parse";

describe("parseCsv", () => {
  it("parses Paris comma CSV with quoted commas", () => {
    const rows = parseCsv('a,b,c\n1,"x, y",3\n');
    expect(rows).toEqual([{ a: "1", b: "x, y", c: "3" }]);
  });
  it("parses Lyon semicolon CSV with BOM and CRLF", () => {
    const rows = parseCsv("﻿N° pièce;Total HT\r\nLY-F2024-00089;1 140,00\r\n", ";");
    expect(rows).toEqual([{ "N° pièce": "LY-F2024-00089", "Total HT": "1 140,00" }]);
  });
  it("handles escaped quotes and embedded newlines", () => {
    const rows = parseCsv('a,b\n"he said ""hi""","line1\nline2"\n');
    expect(rows[0]).toEqual({ a: 'he said "hi"', b: "line1\nline2" });
  });
});

describe("eurosToCents", () => {
  it.each([
    ["1018.5", 101850],
    ["1 140,00", 114000],
    ["8242.09", 824209],
    ["10 000,00", 1000000],
    ["", null],
    ["abc", null],
  ])("%s -> %s", (raw, want) => expect(eurosToCents(raw)).toBe(want));
});

describe("normDate", () => {
  it.each([
    ["2024-12-01", "2024-12-01"],
    ["2024-12-01 08:19", "2024-12-01 08:19"],
    ["01/12/2024 08:43", "2024-12-01 08:43"],
    ["02/12/24", "2024-12-02"],
    ["", null],
  ])("%s -> %s", (raw, want) => expect(normDate(raw)).toBe(want));
});

it("durationToMin", () => {
  expect(durationToMin("1h16")).toBe(76);
  expect(durationToMin("0h34")).toBe(34);
  expect(durationToMin("")).toBe(null);
});

it("branchFromSite", () => {
  expect(branchFromSite("Vénissieux")).toBe("lyon");
  expect(branchFromSite("Gennevilliers")).toBe("paris");
});
