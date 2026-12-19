/// <reference types="vite/client" />

// Imports ui/src, so web/tsconfig.json excludes *.ui.test.ts (Vercel builds web without React). Vitest still runs it.
// Ported from PR #6 (Lewis): the UI shows the same booking day the server stored, and Approve sits above the line items.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetShared, LIVE_QUERIES } from "../../../../ui/src/backend/live";
import { guideMessages } from "../../../../ui/src/backend/live-threads";

const response = (body: unknown, status = 200) => Response.json(body, { status });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  forgetShared();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Dispatch thread", () => {
  it("shows the stored booking day as it is, with no shift", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-19T12:00:00Z") });
    fetchMock.mockResolvedValue(response({
      handoffs: [{ id: "h1" }, { id: "h2", consumed_at: "now" }, { id: "h3" }],
      calendar: [
        { created_from_handoff: "h1", date: "2026-12-22", planning_date: "2026-12-01", slot: "matin" },
        { created_from_handoff: "h3", date: "invalid", slot: "pm" },
      ],
    }));
    const messages = await guideMessages("thread_dispatch", () => []);
    const text = messages?.[0].text ?? "";
    expect(text).toContain("Job 1: booked for Tue, 22 Dec 2026, morning");
    expect(text).not.toContain("1 Dec 2026");
    expect(text).toContain("Job 3: booked for a day still to confirm, afternoon");
  });
});

describe("quote view", () => {
  it("puts the approve step above the line items", async () => {
    const ts = "2026-12-19T12:00:00Z";
    fetchMock.mockImplementation(async (url) => String(url) === "/api/employees"
      ? response({ employees: [] })
      : response({ view: {
        quote: { id: "Q-1", state: "ready_for_review", ready_at: ts, value_cents: 25042, lines: [] },
        approval: { state: "pending" },
        events: [],
      } }));
    const messages = await LIVE_QUERIES["messages:list"]({ threadId: "case_demo" }) as { _id: string; text: string }[];
    const quote = messages.find((m) => m._id.startsWith("quote_"))?.text ?? "";
    expect(quote).toContain("Approve the quote");
    expect(quote.indexOf("Approve the quote")).toBeLessThan(quote.indexOf("| Line |"));
  });
});
