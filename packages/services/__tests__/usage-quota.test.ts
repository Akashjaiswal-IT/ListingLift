import { describe, it, expect, beforeEach } from "vitest";
import { peekQuota, consumeQuota, FREE_WRITER_TIERS, type QuotaStore } from "../usage-quota.service";

/** In-memory store with a controllable clock, mirroring Redis INCR + EXPIRE-on-create semantics. */
function memoryStore() {
  let now = 0;
  const data = new Map<string, { count: number; expiresAt: number }>();
  const live = (key: string) => {
    const v = data.get(key);
    if (v && v.expiresAt <= now) {
      data.delete(key);
      return undefined;
    }
    return v;
  };
  const store: QuotaStore = {
    async read(keys) {
      return keys.map((k) => {
        const v = live(k);
        return v ? { count: v.count, ttl: Math.ceil((v.expiresAt - now) / 1000) } : { count: 0, ttl: -1 };
      });
    },
    async increment(keys, windows) {
      keys.forEach((k, i) => {
        const v = live(k);
        if (v) v.count++;
        else data.set(k, { count: 1, expiresAt: now + windows[i]! * 1000 });
      });
    },
  };
  return { store, advance: (seconds: number) => (now += seconds * 1000) };
}

const DAY = 86400;
let mem: ReturnType<typeof memoryStore>;

/** One successful free use, exactly as the procedure does it: peek, then consume. */
async function use(userId = "u1") {
  const status = await peekQuota("writer", userId, FREE_WRITER_TIERS, mem.store);
  if (status.allowed) await consumeQuota("writer", userId, FREE_WRITER_TIERS, mem.store);
  return status;
}

beforeEach(() => {
  mem = memoryStore();
});

describe("free writer quota (3/day, 9/week, 27/month, 81/year)", () => {
  it("has exactly the owner's four tiers", () => {
    expect(FREE_WRITER_TIERS.map((t) => [t.name, t.limit])).toEqual([
      ["day", 3],
      ["week", 9],
      ["month", 27],
      ["year", 81],
    ]);
  });

  it("allows 3 uses a day, then blocks the 4th until the day resets", async () => {
    for (let i = 0; i < 3; i++) expect((await use()).allowed).toBe(true);
    const fourth = await use();
    expect(fourth).toMatchObject({ allowed: false, blockedBy: "day" });
    expect(fourth.resetInSeconds).toBeGreaterThan(0);
    expect(fourth.resetInSeconds).toBeLessThanOrEqual(DAY);

    mem.advance(DAY + 1);
    expect((await use()).allowed).toBe(true);
  });

  it("blocks on the weekly limit (9) even when today's 3 are unused", async () => {
    for (let day = 0; day < 3; day++) {
      for (let i = 0; i < 3; i++) expect((await use()).allowed).toBe(true);
      mem.advance(DAY + 1);
    }
    // Day 4 of the week: nothing used today, but 9 used this week.
    const res = await use();
    expect(res).toMatchObject({ allowed: false, blockedBy: "week" });
    expect(res.remaining.day).toBe(3);
  });

  it("blocks on the monthly limit (27) and the yearly limit (81)", async () => {
    // One week = 3 days of 3 uses, then wait out the rest of the 7-day window.
    const fullWeek = async () => {
      for (let day = 0; day < 3; day++) {
        for (let i = 0; i < 3; i++) expect((await use()).allowed).toBe(true);
        mem.advance(DAY);
      }
      mem.advance(4 * DAY + 1);
    };
    // 3 full weeks = 27 uses within the first 30 days -> the month is full.
    for (let week = 0; week < 3; week++) await fullWeek();
    expect(await use()).toMatchObject({ allowed: false, blockedBy: "month" });

    // Two more months of 27 = 81 for the year.
    for (let month = 0; month < 2; month++) {
      mem.advance(9 * DAY); // past the end of the current 30-day month window
      for (let week = 0; week < 3; week++) await fullWeek();
      expect(await use()).toMatchObject({ allowed: false, blockedBy: "month" });
    }
    mem.advance(9 * DAY);
    const res = await use();
    expect(res).toMatchObject({ allowed: false, blockedBy: "year" });
    expect(res.remaining).toMatchObject({ day: 3, week: 9, month: 27, year: 0 });
  });

  it("peeking never counts a use (refused / invalid / failed requests are free)", async () => {
    for (let i = 0; i < 10; i++) await peekQuota("writer", "u1", FREE_WRITER_TIERS, mem.store);
    const status = await peekQuota("writer", "u1", FREE_WRITER_TIERS, mem.store);
    expect(status).toEqual({ allowed: true, remaining: { day: 3, week: 9, month: 27, year: 81 } });
  });

  it("one successful use counts once against every tier", async () => {
    await use();
    const status = await peekQuota("writer", "u1", FREE_WRITER_TIERS, mem.store);
    expect(status.remaining).toEqual({ day: 2, week: 8, month: 26, year: 80 });
  });

  it("users and scopes are counted separately", async () => {
    for (let i = 0; i < 3; i++) await use("u1");
    expect((await use("u2")).allowed).toBe(true);
    expect((await peekQuota("other", "u1", FREE_WRITER_TIERS, mem.store)).allowed).toBe(true);
  });

  it("refuses (fails closed) when the counters can't be read", async () => {
    const broken: QuotaStore = {
      read: async () => {
        throw new Error("redis down");
      },
      increment: async () => {},
    };
    await expect(peekQuota("writer", "u1", FREE_WRITER_TIERS, broken)).rejects.toThrow();
  });
});
