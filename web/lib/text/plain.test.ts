import { describe, expect, it } from "vitest";
import { plainDate, plainText, sourceLabel } from "./plain";

describe("plain wording", () => {
  it("rewrites stored labels", () => {
    expect(plainText("Simulated reply from Sandrine: JOINT-UNI-100")).toBe("Sandrine confirmed the part");
    expect(plainText("Tom asked Sandrine which door seal fits (sandbox, not delivered)")).toBe("Tom asked Sandrine which door seal fits");
    expect(plainText("Tom replied on the email thread (ack in review)")).toBe("Tom replied to the customer");
    expect(plainText("Tom opened case TOM-QDE7HF and quote Q-2026-L0074")).toBe("Tom opened a new repair case");
    expect(plainText("Tom drafted quote Q-2026-L0074: €250.42 excl. VAT, ready for review")).toBe("Tom drafted a quote: €250.42");
    expect(plainText("Tom's email reply did not go out (failed_final)")).toBe("Tom's reply could not be delivered");
    expect(plainText("Here is a demo quote. This is a demo quote, not a commercial offer.")).toBe("Here is a quote. This quote is not a commercial offer.");
    expect(plainText("Cost [1](cite:1 \"A\") [1](cite:1 \"A\") ok")).toBe("Cost [1](cite:1 \"A\") ok");
    expect(plainText("See documents/grille_tarifaire_2026.md")).toBe("See 2026 rate card");
  });
  it("labels sources and dates", () => {
    expect(sourceLabel("stock/catalogue_pieces.csv")).toBe("Parts catalogue");
    expect(sourceLabel("documents/grille_tarifaire_2026.md")).toBe("2026 rate card");
    expect(plainDate("2026-12-19T12:43:02.079Z", false)).toBe("19 Dec 2026");
  });
});
