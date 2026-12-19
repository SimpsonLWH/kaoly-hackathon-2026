import { describe, expect, it } from "vitest";
import { eurosToCents, median, parseCsv } from "../csv";
import { billableHours, detectMachineType } from "../evidence";
import { loadTomData } from "../data";

describe("csv helpers", () => {
  it("parses Lyon semicolon CSV with BOM and French decimals", () => {
    const rows = parseCsv('﻿Code;Total HT\n411LY0001;"1 140,00"\n');
    expect(rows).toEqual([{ Code: "411LY0001", "Total HT": "1 140,00" }]);
    expect(eurosToCents(rows[0]["Total HT"])).toBe(114000);
  });
  it("parses Paris comma CSV with quoted commas", () => {
    const rows = parseCsv('a,b\n1,"x, y"\n');
    expect(rows[0].b).toBe("x, y");
    expect(eurosToCents("8242.09")).toBe(824209);
    expect(eurosToCents("")).toBeNull();
  });
  it("median and billable hours follow the rate card rule", () => {
    expect(median([1, 3, 2])).toBe(2);
    expect(billableHours(20)).toBe(1);
    expect(billableHours(72)).toBe(1.5);
    expect(billableHours(91)).toBe(2);
  });
  it("detects machine type from free text", () => {
    expect(detectMachineType("Your bakery freezer died")).toBe("Chambre froide négative");
    expect(detectMachineType("notre vitrine ne refroidit plus")).toBe("Vitrine réfrigérée");
  });
});

describe("real data", () => {
  it("derives the freezer profile and rate card from raw files", () => {
    const d = loadTomData();
    expect(d.rates.travel.paris.cents).toBe(7900);
    expect(d.rates.labour_per_hour.paris.cents).toBe(9200);
    expect(d.rates.labour_per_hour.lyon.cents).toBe(8600);
    const p = d.profiles.get("Chambre froide négative")!;
    expect(p.sample_visits).toBe(1893);
    expect(p.median_onsite_min).toBe(72);
    expect(p.labour_hours).toBe(1.5);
    expect(p.top_family).toBe("JOINT");
    expect(p.top_technician?.id).toBe("human:paris:E058");
    expect(d.quotes.length).toBe(4864);
  });
});
