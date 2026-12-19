// The owner's raw edit of a wiki page (convex/wikiSave.ts). The page is shown as one text, a blank line between blocks; the edit is turned back
// into the blocks it changed, each with the version it was showing, so a block that moved on is refused instead of overwritten.

export interface RawBlock {
  id: string;
  version: number;
  text: string;
}

export type RawEdit =
  | { op: "replace"; blockId: string; version: number; text: string }
  | { op: "delete"; blockId: string; version: number }
  | { op: "insert"; after: { blockId: string; version: number } | null; text: string };

export const rawText = (blocks: readonly RawBlock[]): string => blocks.map((b) => b.text).join("\n\n");

const paragraphs = (text: string): string[] =>
  text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

/** The edits that turn `blocks` into `text`. The untouched start and end are kept as they are; what lies between is matched in
 * order: a changed paragraph replaces its block, extra paragraphs are inserted, missing ones deleted. */
export function rawEdits(blocks: readonly RawBlock[], text: string): RawEdit[] {
  const next = paragraphs(text);
  let head = 0;
  while (head < blocks.length && head < next.length && blocks[head]?.text.trim() === next[head]) head++;
  let tail = 0;
  while (
    tail < blocks.length - head &&
    tail < next.length - head &&
    blocks[blocks.length - 1 - tail]?.text.trim() === next[next.length - 1 - tail]
  )
    tail++;
  const oldMid = blocks.slice(head, blocks.length - tail);
  const newMid = next.slice(head, next.length - tail);
  const edits: RawEdit[] = [];
  const paired = Math.min(oldMid.length, newMid.length);
  for (let i = 0; i < paired; i++) {
    const b = oldMid[i] as RawBlock;
    edits.push({ op: "replace", blockId: b.id, version: b.version, text: newMid[i] as string });
  }
  for (const b of oldMid.slice(paired)) edits.push({ op: "delete", blockId: b.id, version: b.version });
  const anchor: RawBlock | null = paired > 0 ? (oldMid[paired - 1] as RawBlock) : (blocks[head - 1] ?? null);
  // A new block has no id yet, so several new paragraphs all go after the same block, last first, and end up in order.
  for (const t of newMid.slice(paired).reverse()) {
    edits.push({ op: "insert", after: anchor ? { blockId: anchor.id, version: anchor.version } : null, text: t });
  }
  return edits;
}
