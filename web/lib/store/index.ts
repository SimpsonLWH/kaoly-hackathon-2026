import { Redis } from "@upstash/redis";
import type { Store } from "../contract";
import { MemoryStore } from "./memory";
import { RedisStore } from "./redis";

export { MemoryStore } from "./memory";
export { RedisStore } from "./redis";

export type StoreKind = "redis" | "memory";

// Cache on globalThis so every route module in one process shares the same store.
const g = globalThis as unknown as { __kaolyStore?: { store: Store; kind: StoreKind } | null };

function redisEnv(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/** Returns the shared Store. Upstash Redis when its env vars exist, else in-memory (per-instance, not durable). */
export function getStore(): Store {
  return getStoreInfo().store;
}

export function getStoreInfo(): { store: Store; kind: StoreKind } {
  if (g.__kaolyStore) return g.__kaolyStore;
  const env = redisEnv();
  g.__kaolyStore = env
    ? { store: new RedisStore(new Redis({ url: env.url, token: env.token })), kind: "redis" }
    : { store: new MemoryStore(), kind: "memory" };
  return g.__kaolyStore;
}

/** Test hook: replace the shared store. */
export function setStoreForTests(store: Store | null): void {
  g.__kaolyStore = store ? { store, kind: "memory" } : null;
}
