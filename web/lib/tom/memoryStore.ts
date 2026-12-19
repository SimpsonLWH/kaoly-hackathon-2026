// In-memory Store for tests and for running without the foundation store. Not shared across server instances.
import type { Store } from "../contract";

export function memoryStore(): Store {
  const kv = new Map<string, unknown>();
  const lists = new Map<string, unknown[]>();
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
      if (!lists.has(list)) lists.set(list, []);
      lists.get(list)!.push(clone(value));
    },
    async range<T>(list: string, start: number, end: number) {
      const l = (lists.get(list) ?? []) as T[];
      // Redis LRANGE semantics: end is inclusive, -1 means last.
      const e = end < 0 ? l.length + end : end;
      return clone(l.slice(start < 0 ? Math.max(0, l.length + start) : start, e + 1));
    },
    async incrBy(key: string, by: number) {
      const v = ((kv.get(key) as number) ?? 0) + by;
      kv.set(key, v);
      return v;
    },
  };
}
