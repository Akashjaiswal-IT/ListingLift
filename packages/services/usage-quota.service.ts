import { getRedisConnection } from "./queue/queue.service";

/**
 * Multi-tier usage quotas for FREE features that cost us money (e.g. the free listing copy writer).
 *
 * Unlike checkRateLimit, which counts every attempt (and lets traffic through when Redis is down),
 * a quota is checked in two steps so only SUCCESSFUL uses are counted:
 *   1. peekQuota    - read every tier's counter; refuse if any tier is full. Nothing is counted.
 *   2. consumeQuota - after the work succeeded, add one use to every tier at once.
 * A refused, invalid or failed request therefore never uses up a free try. And because a free
 * feature must never turn into unlimited spending, peekQuota FAILS CLOSED: if the counters can't be
 * read, the request is refused ("temporarily unavailable").
 *
 * Windows are fixed windows that start at the user's first use in that window (same semantics as
 * the existing limiter), so there is no calendar or timezone handling. Two requests racing between
 * peek and consume can overshoot a tier by at most the number of parallel requests (1-2 uses).
 */

export type QuotaTierName = "day" | "week" | "month" | "year";

export interface QuotaTier {
  name: QuotaTierName;
  limit: number;
  windowSeconds: number;
}

/** Owner decision (2026-12-01): 3 per day, 9 per week, 27 per month, 81 per year, per user. */
export const FREE_WRITER_TIERS: readonly QuotaTier[] = [
  { name: "day", limit: 3, windowSeconds: 24 * 60 * 60 },
  { name: "week", limit: 9, windowSeconds: 7 * 24 * 60 * 60 },
  { name: "month", limit: 27, windowSeconds: 30 * 24 * 60 * 60 },
  { name: "year", limit: 81, windowSeconds: 365 * 24 * 60 * 60 },
];

export interface QuotaStatus {
  allowed: boolean;
  /** The first (shortest) tier that is full, when not allowed. */
  blockedBy?: QuotaTierName;
  /** Seconds until the blocking tier frees up again, when not allowed. */
  resetInSeconds?: number;
  /** Uses left in each tier right now. */
  remaining: Record<QuotaTierName, number>;
}

/** Where the counters live. Redis in production; an in-memory map in tests. */
export interface QuotaStore {
  /** Current count (0 if absent) and seconds to expiry (-1 if absent) for each key. */
  read(keys: string[]): Promise<{ count: number; ttl: number }[]>;
  /** Adds one to every key; a key created by this call expires after its window. */
  increment(keys: string[], windowSeconds: number[]): Promise<void>;
}

const quotaKey = (scope: string, userId: string, tier: QuotaTier) => `quota:${scope}:${tier.name}:${userId}`;

const withTimeout = <T>(p: Promise<T>, ms = 1500) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("quota store timeout")), ms))]);

export function redisQuotaStore(getRedis: () => ReturnType<typeof getRedisConnection> = getRedisConnection): QuotaStore {
  return {
    async read(keys) {
      const redis = getRedis();
      const pipeline = redis.pipeline();
      for (const key of keys) {
        pipeline.get(key);
        pipeline.ttl(key);
      }
      const results = (await withTimeout(pipeline.exec())) ?? [];
      return keys.map((_, i) => {
        const [getErr, raw] = results[i * 2] ?? [];
        const [ttlErr, ttl] = results[i * 2 + 1] ?? [];
        if (getErr || ttlErr) throw getErr ?? ttlErr;
        return { count: Number(raw ?? 0) || 0, ttl: Number(ttl ?? -1) };
      });
    },
    async increment(keys, windowSeconds) {
      const redis = getRedis();
      // One atomic script: INCR every key and give a key its expiry the moment it is created
      // (same pattern as checkRateLimit, so a counter can never be left without an expiry).
      await withTimeout(
        redis.eval(
          `for i, key in ipairs(KEYS) do
             local c = redis.call('INCR', key)
             if c == 1 then redis.call('EXPIRE', key, ARGV[i]) end
           end
           return 1`,
          keys.length,
          ...keys,
          ...windowSeconds.map(String)
        )
      );
    },
  };
}

function remainingFrom(tiers: readonly QuotaTier[], counts: { count: number }[]): Record<QuotaTierName, number> {
  const remaining = { day: 0, week: 0, month: 0, year: 0 } as Record<QuotaTierName, number>;
  tiers.forEach((tier, i) => {
    remaining[tier.name] = Math.max(0, tier.limit - (counts[i]?.count ?? 0));
  });
  return remaining;
}

/** Reads every tier without counting anything. Throws if the store can't be read (callers refuse). */
export async function peekQuota(
  scope: string,
  userId: string,
  tiers: readonly QuotaTier[] = FREE_WRITER_TIERS,
  store: QuotaStore = redisQuotaStore()
): Promise<QuotaStatus> {
  const counts = await store.read(tiers.map((t) => quotaKey(scope, userId, t)));
  const remaining = remainingFrom(tiers, counts);
  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i]!;
    if ((counts[i]?.count ?? 0) >= tier.limit) {
      const ttl = counts[i]?.ttl ?? -1;
      return { allowed: false, blockedBy: tier.name, resetInSeconds: ttl > 0 ? ttl : tier.windowSeconds, remaining };
    }
  }
  return { allowed: true, remaining };
}

/** Counts one successful use against every tier. */
export async function consumeQuota(
  scope: string,
  userId: string,
  tiers: readonly QuotaTier[] = FREE_WRITER_TIERS,
  store: QuotaStore = redisQuotaStore()
): Promise<void> {
  await store.increment(
    tiers.map((t) => quotaKey(scope, userId, t)),
    tiers.map((t) => t.windowSeconds)
  );
}
