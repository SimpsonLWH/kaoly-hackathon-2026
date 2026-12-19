/**
 * Columnar JSON packing for the index, to keep files small.
 * Packed: { columns, files, rows } where each row is [...values, srcFileIdx, srcKey|0, srcNote|0].
 * srcKey 0 means "same as the first column". Unpacking restores full records with `src`.
 */
import type { SourceRef } from "../contract";

export interface Packed { v: 1; columns: string[]; files: string[]; rows: unknown[][] }

export function pack<T extends { src: SourceRef }>(records: T[]): Packed {
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const r of records) for (const k of Object.keys(r)) if (k !== "src" && !seen.has(k)) { seen.add(k); columns.push(k); }
  const files: string[] = [];
  const fileIdx = new Map<string, number>();
  const rows = records.map((r) => {
    const rec = r as unknown as Record<string, unknown>;
    let fi = fileIdx.get(r.src.file);
    if (fi === undefined) { fi = files.length; files.push(r.src.file); fileIdx.set(r.src.file, fi); }
    const vals = columns.map((c) => (rec[c] === undefined ? null : rec[c]));
    const key = r.src.key === rec[columns[0]] ? 0 : r.src.key;
    return [...vals, fi, key, r.src.note ?? 0];
  });
  return { v: 1, columns, files, rows };
}

export function unpack<T>(p: Packed): T[] {
  const n = p.columns.length;
  return p.rows.map((row) => {
    const o: Record<string, unknown> = {};
    for (let i = 0; i < n; i++) if (row[i] !== null) o[p.columns[i]] = row[i];
    const key = row[n + 1] === 0 ? String(row[0]) : String(row[n + 1]);
    const src: SourceRef = { file: p.files[row[n] as number], key };
    if (row[n + 2]) src.note = String(row[n + 2]);
    o.src = src;
    return o as T;
  });
}
