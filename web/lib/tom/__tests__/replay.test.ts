import { describe, expect, it } from "vitest";
import type { FeedEvent } from "../../contract";
import { loadTomData } from "../data";
import { memoryStore } from "../memoryStore";
import { histMedian, runReplayBatch } from "../replay";

describe("historical replay", () => {
  it("computes the exact median from a histogram", () => {
    expect(histMedian({ 1: 1, 3: 1 })).toBe(2);
    expect(histMedian({ 5: 3, 9: 1 })).toBe(5);
    expect(histMedian({})).toBeNull();
  });

  it("replays all real quotes in bounded batches, once per row, with honest totals", async () => {
    const store = memoryStore();
    const { quotes } = loadTomData();
    const now = () => new Date("2026-12-19T12:00:00Z");
    let p = await runReplayBatch(store, quotes, { batchSize: 1000, now });
    expect(p.cursor).toBe(1000);
    while (!p.finished_at) p = await runReplayBatch(store, quotes, { batchSize: 1000, now });
    expect(p.processed).toBe(4864);
    expect(p.sent).toBe(4830);
    expect(p.never_sent).toBe(34);
    expect(p.median_request_to_send_days).toBe(6);
    // Running again does not reprocess anything.
    const again = await runReplayBatch(store, quotes, { batchSize: 1000, now });
    expect(again.processed).toBe(4864);
    const feed = await store.range<FeedEvent>("feed:public", 0, -1);
    expect(feed.every((e) => e.simulated && e.mode === "historical_replay" && e.session_id === null)).toBe(true);
    const ev = feed.find((e) => e.ref.quote_id === "DV26-01439")!;
    expect(ev.label).toContain("€8242.09 HT");
    expect(ev.label).toContain("78 days");
    expect(feed.filter((e) => e.label.startsWith("Replay finished"))).toHaveLength(1);
  });
});
