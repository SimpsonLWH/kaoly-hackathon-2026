// Reset hires for the stage: put the Parts coordinator back to "The next hire" and clear the hire vote.
// Deletes ONLY hire keys (plus the docs and plan approvals an asked hire writes as its first task). Quotes, approvals, ledger, counters, email, handoffs and calendar stay untouched.

import { Redis } from "@upstash/redis";
import type { Employee, FeedEvent } from "@/lib/contract";
import { getStoreInfo } from "@/lib/store";
import { MemoryStore } from "@/lib/store/memory";
import { K } from "@/lib/store/keys";
import { PARTS_ID } from "@/lib/dispatch/events";
import { HK } from "@/lib/hire/engine";

/** Ask-and-hire flow (lib/askhire): doc feed events are evt_doc_wd_*, plan approvals apr_wd_*, docs askdoc:*. */
const DOC_EVENT_PREFIX = "evt_doc_wd_";
const PLAN_APPROVAL_PREFIX = "apr_wd_";

/** The few raw operations a reset needs, over Redis or the in-process store. Keys are unprefixed. */
export interface RawKV {
  keys(pattern: string): Promise<string[]>;
  del(keys: string[]): Promise<void>;
  list(key: string): Promise<string[]>; // raw JSON elements
  lrem(key: string, raw: string): Promise<void>;
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, v: T): Promise<void>;
}

const PREFIX = "kaoly:";

function redisKV(): RawKV {
  const url = (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL)!;
  const token = (process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN)!;
  const raw = new Redis({ url, token, automaticDeserialization: false });
  const json = new Redis({ url, token });
  return {
    async keys(pattern) {
      const out: string[] = [];
      let cursor: string | number = 0;
      do {
        const [next, batch]: [string | number, string[]] = await raw.scan(cursor, { match: PREFIX + pattern, count: 1000 });
        out.push(...batch.map((k) => k.slice(PREFIX.length)));
        cursor = next;
      } while (String(cursor) !== "0");
      return [...new Set(out)];
    },
    async del(keys) {
      if (keys.length) await raw.del(...keys.map((k) => PREFIX + k));
    },
    async list(key) {
      return (await raw.lrange(PREFIX + key, 0, -1)) as string[];
    },
    async lrem(key, value) {
      await raw.lrem(PREFIX + key, 0, value);
    },
    async get<T>(key: string) {
      return ((await json.get<T>(PREFIX + key)) ?? null) as T | null;
    },
    async set<T>(key: string, v: T) {
      await json.set(PREFIX + key, v);
    },
  };
}

export function memoryKV(store: MemoryStore): RawKV {
  const m = store as unknown as { kv: Map<string, unknown>; lists: Map<string, unknown[]> };
  const re = (p: string) => new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
  return {
    async keys(pattern) {
      const r = re(pattern);
      return [...m.kv.keys(), ...m.lists.keys()].filter((k) => r.test(k));
    },
    async del(keys) {
      for (const k of keys) {
        m.kv.delete(k);
        m.lists.delete(k);
      }
    },
    async list(key) {
      return (m.lists.get(key) ?? []).map((v) => JSON.stringify(v));
    },
    async lrem(key, value) {
      m.lists.set(key, (m.lists.get(key) ?? []).filter((v) => JSON.stringify(v) !== value));
    },
    get: (k) => store.get(k),
    set: (k, v) => store.set(k, v),
  };
}

export function rawKV(): RawKV {
  const { store, kind } = getStoreInfo();
  if (kind === "redis") return redisKV();
  if (store instanceof MemoryStore) return memoryKV(store);
  throw new Error("unsupported store");
}

export interface ResetReport {
  deleted_keys: string[];
  feed_events_removed: number;
  parts_override_cleared: boolean;
}

/** The hire fields a hire writes on an employee override; a reset removes only these. */
const HIRE_FIELDS = ["status", "hired_at", "origin_story"] as const;

export async function resetHires(kv: RawKV): Promise<ResetReport> {
  // 1. Engine-hired employees, so their override entries (if any) and hire events go too.
  const engine = (await kv.get<Record<string, unknown>>(HK.employees)) ?? {};
  const hiredIds = new Set([PARTS_ID, ...Object.keys(engine)]);

  // 2. "hired" feed events for those employees, from the shared feed and every session feed, plus their once-guards.
  const feeds = [K.feedPublic, ...(await kv.keys("feed:session:*"))];
  let removed = 0;
  const onceKeys: string[] = [];
  for (const f of feeds) {
    for (const raw of await kv.list(f)) {
      let ev: FeedEvent;
      try {
        ev = JSON.parse(raw) as FeedEvent;
      } catch {
        continue;
      }
      const hireEvent = ev.kind === "hired" && hiredIds.has(ev.actor);
      const firstDoc = ev.id.startsWith(DOC_EVENT_PREFIX); // first-task doc written after an asked hire
      if (!hireEvent && !firstDoc) continue;
      await kv.lrem(f, raw);
      onceKeys.push(K.once(`feed:${ev.id}`));
      removed += 1;
    }
  }

  // 3. First-task docs and their "Review the plan" approvals (ids and decision guards), from the ask-and-hire flow.
  const planIds = (await kv.keys(`approval:${PLAN_APPROVAL_PREFIX}*`)).map((k) => k.slice("approval:".length));
  for (const raw of await kv.list(K.approvals)) {
    let id: unknown;
    try {
      id = JSON.parse(raw);
    } catch {
      continue;
    }
    if (typeof id === "string" && id.startsWith(PLAN_APPROVAL_PREFIX)) await kv.lrem(K.approvals, raw);
  }

  // 4. Hire records, hire list, job specs, engine roster and vote keys.
  const keys = [
    ...(await kv.keys(`hire:*:${PARTS_ID}`)),
    ...(await kv.keys("hire:spec:*")),
    ...(await kv.keys("hirevote:*")),
    HK.employees,
    K.hires,
    ...onceKeys,
    ...(await kv.keys("askdoc:*")),
    ...planIds.map((id) => K.approval(id)),
    ...planIds.map((id) => K.once(`approval-decision:${id}`)),
  ];
  const unique = [...new Set(keys)];
  await kv.del(unique);

  // 5. Hire fields on the Parts coordinator's override (and any engine hire's), so the seed "not hired" shows again.
  const overrides = (await kv.get<Record<string, Partial<Employee>>>(K.employeeOverrides)) ?? {};
  let cleared = false;
  for (const id of hiredIds) {
    const o = overrides[id];
    if (!o) continue;
    for (const f of HIRE_FIELDS) delete o[f];
    if (Object.keys(o).length === 0) delete overrides[id];
    cleared = true;
  }
  if (cleared) await kv.set(K.employeeOverrides, overrides);

  return { deleted_keys: unique, feed_events_removed: removed, parts_override_cleared: cleared };
}
