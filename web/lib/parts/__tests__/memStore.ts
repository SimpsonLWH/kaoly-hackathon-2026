// In-memory Store for tests. Redis-like range: end -1 means "to the end".
import type { Store } from "../../contract";

export function memStore(): Store & { dump: () => Map<string, unknown> } {
  const kv = new Map<string, unknown>();
  const lists = new Map<string, unknown[]>();
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  return {
    dump: () => kv,
    async get<T>(k: string) {
      return kv.has(k) ? clone(kv.get(k) as T) : null;
    },
    async set<T>(k: string, v: T) {
      kv.set(k, clone(v));
    },
    async setIfAbsent<T>(k: string, v: T) {
      if (kv.has(k)) return false;
      kv.set(k, clone(v));
      return true;
    },
    async push<T>(l: string, v: T) {
      lists.set(l, [...(lists.get(l) ?? []), clone(v)]);
    },
    async range<T>(l: string, s: number, e: number) {
      const a = lists.get(l) ?? [];
      return clone(a.slice(s, e < 0 ? a.length + e + 1 : e + 1) as T[]);
    },
    async incrBy(k: string, by: number) {
      const n = ((kv.get(k) as number) ?? 0) + by;
      kv.set(k, n);
      return n;
    },
  };
}
