import { Redis } from "@upstash/redis";
import type { Store } from "../contract";

/** Upstash Redis Store. Values are JSON; setIfAbsent uses SET NX (atomic on the server). */
export class RedisStore implements Store {
  constructor(private r: Redis, private prefix = "kaoly:") {}

  private k(key: string) {
    return this.prefix + key;
  }
  async get<T>(key: string): Promise<T | null> {
    return ((await this.r.get<T>(this.k(key))) ?? null) as T | null;
  }
  async set<T>(key: string, value: T): Promise<void> {
    await this.r.set(this.k(key), value);
  }
  async setIfAbsent<T>(key: string, value: T): Promise<boolean> {
    const res = await this.r.set(this.k(key), value, { nx: true });
    return res === "OK";
  }
  async push<T>(list: string, value: T): Promise<void> {
    await this.r.rpush(this.k(list), value);
  }
  async range<T>(list: string, start: number, end: number): Promise<T[]> {
    return (await this.r.lrange<T>(this.k(list), start, end)) as T[];
  }
  async incrBy(key: string, by: number): Promise<number> {
    return this.r.incrby(this.k(key), by);
  }
}
