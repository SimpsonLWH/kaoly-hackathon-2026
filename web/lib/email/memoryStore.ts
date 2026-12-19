// In-memory Store for tests and local mock mode. Not shared across server instances.
import type { Store } from "../contract";

export function memoryStore(): Store & { dump(): Map<string, unknown> } {
  const kv = new Map<string, unknown>();
  const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));
  return {
    async get<T>(key: string) {
      return kv.has(key) ? clone(kv.get(key) as T) : null;
    },
    async set<T>(key: string, value: T) {
      kv.set(key, clone(value));
    },
    async setIfAbsent<T>(key: string, value: T) {
      if (kv.has(key)) return false;
      kv.set(key, clone(value));
      return true;
    },
    async push<T>(list: string, value: T) {
      const arr = (kv.get(list) as T[] | undefined) ?? [];
      arr.push(clone(value));
      kv.set(list, arr);
    },
    async range<T>(list: string, start: number, end: number) {
      const arr = (kv.get(list) as T[] | undefined) ?? [];
      return clone(arr.slice(start, end < 0 ? arr.length + end + 1 : end + 1));
    },
    async incrBy(key: string, by: number) {
      const n = ((kv.get(key) as number | undefined) ?? 0) + by;
      kv.set(key, n);
      return n;
    },
    dump: () => kv,
  };
}
