/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetShared, LIVE_QUERIES } from "../../../../ui/src/backend/live";
import { guideMessages, runAction } from "../../../../ui/src/backend/live-threads";

const response = (body: unknown, status = 200) => Response.json(body, { status });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  forgetShared();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("hackathon demo copy", () => {
  it("distinguishes a manual demo quote from an emailed quote on Home", async () => {
    fetchMock.mockResolvedValue(response({ items: [
      { kind: "quote", state: "pending", title: "Quote Q-1 for Historical customer: four", amount_cents: 25042 },
      { kind: "quote", state: "pending", title: "Quote Q-2 for Email requester AB3D5F: four", amount_cents: 25042, on_approve: "Tom emails the PDF quote" },
    ] }));
    const cards = await LIVE_QUERIES["teamsJoin:listRequestsAwaitingMyReview"]({});
    expect(cards).toMatchObject([
      { approval: { title: "Quote for Historical customer: oven repair", approveLabel: "Approve demo quote", note: "Internal demo approval only. No email is sent." } },
      { approval: { title: "Quote for an email customer: oven repair", approveLabel: "Approve and email quote" } },
    ]);
  });

  it("keeps the historical quote age and price without promising to send it", async () => {
    fetchMock.mockResolvedValue(response({ items: [
      { kind: "quote", state: "pending", title: "Send this 78-day-old quote: €8,242.09", amount_cents: 824209, on_approve: "The quote is marked approved and goes to Dispatch. No email is sent." },
    ] }));
    await expect(LIVE_QUERIES["teamsJoin:listRequestsAwaitingMyReview"]({})).resolves.toMatchObject([
      { approval: { title: "Review this 78-day-old quote: €8,242.09", approveLabel: "Approve demo quote", note: "Internal demo approval only. No email is sent." } },
    ]);
  });

  it("puts approval above the line items and labels the inferred technician reply", async () => {
    const ts = "2026-12-19T12:00:00Z";
    fetchMock.mockImplementation(async (url) => String(url) === "/api/employees"
      ? response({ employees: [] })
      : response({ view: {
        quote: { id: "Q-1", state: "ready_for_review", ready_at: ts, value_cents: 25042 },
        approval: { state: "pending" },
        meta: { thread: [{ id: "reply", kind: "reply", from: "tech", ts, simulated: true, label: "Reply from Sandrine (technician)", text: "Likely part: seal." }] },
        events: [
          { kind: "chase_sent", ts, simulated: true, label: "Tom asked Sandrine which part fits (internal question, not delivered)" },
          { kind: "reply_attached", ts, simulated: true, label: "Reply from Sandrine (technician): seal" },
          { actor: "emp_tom_01", kind: "draft_ready", ts, simulated: false, label: "Tom drafted quote Q-1: €250.42" },
        ],
      } }));
    const messages = await LIVE_QUERIES["messages:list"]({ threadId: "case_demo" }) as { _id: string; text: string }[];
    expect(messages[0].text).toContain("Approve demo quote");
    expect(messages[0].text.indexOf("Approve demo quote")).toBeLessThan(messages[0].text.indexOf("| Line |"));
    expect(messages.find((m) => m._id === "reply")?.text).toContain("Simulated technician lead · historical inference");
    expect(messages.find((m) => m._id === "timeline_case_demo")?.text).toContain("Simulated technician lead (Sandrine — historical inference)");
    expect(messages.find((m) => m._id === "timeline_case_demo")?.text).toContain("Tom drafted a technician question; it was not sent.");
    expect(messages.find((m) => m._id === "timeline_case_demo")?.text).toContain("Tom drafted a quote, ready for your OK · €250.42");
  });

  it("reports internal approval and propagates a rejected approval request", async () => {
    fetchMock
      .mockResolvedValueOnce(response({ view: { quote: { sent_simulated: true } } }))
      .mockResolvedValueOnce(response({ error: "quote is rejected" }, 409));
    await expect(runAction("case-approve:case_demo")).resolves.toBe("Internal approval recorded. No email sent.");
    await expect(runAction("case-approve:case_demo")).rejects.toThrow("quote is rejected");
  });
});

describe("Dispatch sandbox booking", () => {
  afterEach(() => vi.useRealTimers());

  it("preserves a past booking and doesn't invent dates for unresolved or invalid slots", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-19T12:00:00Z") });
    fetchMock.mockResolvedValue(response({
      handoffs: [{ id: "h1" }, { id: "h2", consumed_at: "now" }, { id: "h3" }],
      calendar: [
        { created_from_handoff: "h1", date: "2026-12-01", slot: "matin" },
        { created_from_handoff: "h3", date: "invalid", slot: "pm" },
      ],
    }));
    const messages = await guideMessages("thread_dispatch", () => []);
    expect(messages?.[0].text).toContain("sandbox booking · Tue, 1 Dec 2026, morning");
    expect(messages?.[0].text).toContain("Job 2: no booking made");
    expect(messages?.[0].text).toContain("date unavailable");
  });

  it("explains the empty state and reports a failed read", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-20T12:00:00Z") });
    fetchMock.mockResolvedValueOnce(response({})).mockResolvedValueOnce(response({}, 503));
    const empty = await guideMessages("thread_dispatch", () => []);
    expect(empty?.[0].text).toContain("No handoffs yet");
    vi.advanceTimersByTime(6000);
    const failure = await guideMessages("thread_dispatch", () => []);
    expect(failure?.[0].text).toContain("The API did not answer: /api/dispatch: 503");
  });
});
