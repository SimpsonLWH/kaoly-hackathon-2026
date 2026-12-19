import { describe, expect, it } from "vitest";
import { readQuote, resultLine } from "../../../ui/src/terrain-model";

describe("terrain result line", () => {
  it("names the part, the hours and the price in French", () => {
    const r = readQuote({
      value_cents: 25042,
      lines: [
        { label: "Travel (flat fee, Île-de-France)", qty: 1, unit_cents: 7900 },
        { label: "Labour, 1.5 h (median 74 min on site)", qty: 1.5, unit_cents: 9200 },
        { label: "Joint de porte magnétique (JOINT-UNI-100)", qty: 1, unit_cents: 3342 },
      ],
    });
    expect(r.partRef).toBe("JOINT-UNI-100");
    expect(resultLine(r)).toBe("Tom a créé le devis : 1 joint de porte magnétique, 1,5 h · 250,42 € HT.");
  });
  it("keeps the price when no part is named", () => {
    expect(resultLine(readQuote({ value_cents: 17100, lines: [] }))).toBe("Tom a créé le devis : 171,00 € HT.");
  });
});
