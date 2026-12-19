import type { Store } from "../contract";

/** In-process Store. Single-threaded JS makes setIfAbsent atomic within one process. */
export class MemoryStore implements Store {
  private kv = new Map<string, unknown>();
  private lists = new Map<string, unknown[]>();

  async get<T>(key: string): Promise<T | null> {
    return this.kv.has(key) ? (structuredClone(this.kv.get(key)) as T) : null;
  }
  async set<T>(key: string, value: T): Promise<void> {
    this.kv.set(key, structuredClone(value));
  }
  async setIfAbsent<T>(key: string, value: T): Promise<boolean> {
    if (this.kv.has(key)) return false;
    this.kv.set(key, structuredClone(value));
    return true;
  }
  async push<T>(list: string, value: T): Promise<void> {
    const arr = this.lists.get(list) ?? [];
    arr.push(structuredClone(value));
    this.lists.set(list, arr);
  }
  /** Inclusive end, like Redis LRANGE. Negative indexes count from the end. */
  async range<T>(list: string, start: number, end: number): Promise<T[]> {
    const arr = this.lists.get(list) ?? [];
    const n = arr.length;
    const s = start < 0 ? Math.max(n + start, 0) : start;
    const e = end < 0 ? n + end : Math.min(end, n - 1);
    if (s > e) return [];
    return structuredClone(arr.slice(s, e + 1)) as T[];
  }
  async incrBy(key: string, by: number): Promise<number> {
    const cur = (this.kv.get(key) as number | undefined) ?? 0;
    const next = cur + by;
    this.kv.set(key, next);
    return next;
  }
}
