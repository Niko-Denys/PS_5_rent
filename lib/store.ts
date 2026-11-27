import { Redis } from "@upstash/redis";

/**
 * Мінімальний інтерфейс сховища «ключ-значення».
 * На Vercel — Upstash Redis (дані не зникають між запусками serverless-функцій).
 * Локально без змінних Upstash — тимчасове сховище в пам'яті (лише для розробки).
 */
export interface Store {
  getJSON<T>(key: string): Promise<T | null>;
  setJSON(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  sadd(key: string, member: string): Promise<void>;
  srem(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
  sismember(key: string, member: string): Promise<boolean>;
  scard(key: string): Promise<number>;
  zadd(key: string, score: number, member: string): Promise<void>;
  /** Елементи від найбільшого score до найменшого */
  zrevrange(key: string, start: number, stop: number): Promise<string[]>;
  zcard(key: string): Promise<number>;
  /** INCR з TTL на першому інкременті (для обмеження частоти) */
  incrWithTtl(key: string, ttlSeconds: number): Promise<number>;
}

/* ----------------------------- Upstash Redis ----------------------------- */

class UpstashStore implements Store {
  constructor(private r: Redis) {}

  async getJSON<T>(key: string) {
    return ((await this.r.get<T>(key)) ?? null) as T | null;
  }
  async setJSON(key: string, value: unknown) {
    await this.r.set(key, value);
  }
  async del(key: string) {
    await this.r.del(key);
  }
  async sadd(key: string, member: string) {
    await this.r.sadd(key, member);
  }
  async srem(key: string, member: string) {
    await this.r.srem(key, member);
  }
  async smembers(key: string) {
    const res = await this.r.smembers(key);
    return (res as unknown[]).map(String);
  }
  async sismember(key: string, member: string) {
    return (await this.r.sismember(key, member)) === 1;
  }
  async scard(key: string) {
    return this.r.scard(key);
  }
  async zadd(key: string, score: number, member: string) {
    await this.r.zadd(key, { score, member });
  }
  async zrevrange(key: string, start: number, stop: number) {
    const res = await this.r.zrange<unknown[]>(key, start, stop, { rev: true });
    return res.map(String);
  }
  async zcard(key: string) {
    return this.r.zcard(key);
  }
  async incrWithTtl(key: string, ttlSeconds: number) {
    const n = await this.r.incr(key);
    if (n === 1) await this.r.expire(key, ttlSeconds);
    return n;
  }
}

/* ------------------------- Пам'ять (локальна розробка) ------------------------- */

interface MemData {
  kv: Map<string, string>;
  sets: Map<string, Set<string>>;
  zsets: Map<string, Map<string, number>>;
  ttl: Map<string, number>;
}

class MemoryStore implements Store {
  constructor(private d: MemData) {}

  private set(key: string) {
    let s = this.d.sets.get(key);
    if (!s) this.d.sets.set(key, (s = new Set()));
    return s;
  }
  private zset(key: string) {
    let z = this.d.zsets.get(key);
    if (!z) this.d.zsets.set(key, (z = new Map()));
    return z;
  }

  async getJSON<T>(key: string) {
    const v = this.d.kv.get(key);
    return v === undefined ? null : (JSON.parse(v) as T);
  }
  async setJSON(key: string, value: unknown) {
    this.d.kv.set(key, JSON.stringify(value));
  }
  async del(key: string) {
    this.d.kv.delete(key);
    this.d.sets.delete(key);
    this.d.zsets.delete(key);
  }
  async sadd(key: string, member: string) {
    this.set(key).add(member);
  }
  async srem(key: string, member: string) {
    this.set(key).delete(member);
  }
  async smembers(key: string) {
    return [...this.set(key)];
  }
  async sismember(key: string, member: string) {
    return this.set(key).has(member);
  }
  async scard(key: string) {
    return this.set(key).size;
  }
  async zadd(key: string, score: number, member: string) {
    this.zset(key).set(member, score);
  }
  async zrevrange(key: string, start: number, stop: number) {
    const sorted = [...this.zset(key).entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
    return sorted.slice(start, stop < 0 ? undefined : stop + 1);
  }
  async zcard(key: string) {
    return this.zset(key).size;
  }
  async incrWithTtl(key: string, ttlSeconds: number) {
    const exp = this.d.ttl.get(key);
    if (exp && exp < Date.now()) {
      this.d.kv.delete(key);
      this.d.ttl.delete(key);
    }
    const n = Number(this.d.kv.get(key) ?? 0) + 1;
    this.d.kv.set(key, String(n));
    if (n === 1) this.d.ttl.set(key, Date.now() + ttlSeconds * 1000);
    return n;
  }
}

/* ----------------------------- Вибір сховища ----------------------------- */

const g = globalThis as unknown as { __ps5Store?: Store; __ps5Mem?: MemData; __ps5Warned?: boolean };

export function isPersistentStore(): boolean {
  return Boolean(
    (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
      (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN),
  );
}

export function getStore(): Store {
  if (g.__ps5Store) return g.__ps5Store;

  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (url && token) {
    g.__ps5Store = new UpstashStore(new Redis({ url, token }));
  } else {
    if (!g.__ps5Warned) {
      console.warn(
        "[store] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN не задані — використовується тимчасове сховище в пам'яті. " +
          "На Vercel дані зникатимуть! Підключіть Upstash Redis (див. README).",
      );
      g.__ps5Warned = true;
    }
    g.__ps5Mem ??= { kv: new Map(), sets: new Map(), zsets: new Map(), ttl: new Map() };
    g.__ps5Store = new MemoryStore(g.__ps5Mem);
  }
  return g.__ps5Store;
}
