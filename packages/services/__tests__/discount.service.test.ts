import { describe, it, expect, vi, beforeEach } from "vitest";

const findOne = vi.fn();

vi.mock("@repo/database", () => ({
  SALE_OFFER_KEY: "site",
  SaleOffer: { findOne: (...a: unknown[]) => ({ lean: () => findOne(...a) }) },
}));

import { isSaleInEffect, getActiveSale, resolveOrderPrice } from "../discount.service";

const NOW = new Date("2026-12-20T12:00:00Z");
const HOUR = 3600_000;

describe("isSaleInEffect", () => {
  it("is on with no window", () => {
    expect(isSaleInEffect({ enabled: true }, NOW)).toBe(true);
  });
  it("is off when switched off, even inside its window", () => {
    expect(isSaleInEffect({ enabled: false, startsAt: new Date(NOW.getTime() - HOUR) }, NOW)).toBe(false);
  });
  it("has not started yet", () => {
    expect(isSaleInEffect({ enabled: true, startsAt: new Date(NOW.getTime() + HOUR) }, NOW)).toBe(false);
  });
  it("has ended (end time is exclusive)", () => {
    expect(isSaleInEffect({ enabled: true, endsAt: new Date(NOW.getTime() - HOUR) }, NOW)).toBe(false);
    expect(isSaleInEffect({ enabled: true, endsAt: NOW }, NOW)).toBe(false);
  });
  it("is running inside its window", () => {
    expect(
      isSaleInEffect({ enabled: true, startsAt: new Date(NOW.getTime() - HOUR), endsAt: new Date(NOW.getTime() + HOUR) }, NOW),
    ).toBe(true);
  });
});

describe("resolveOrderPrice", () => {
  beforeEach(() => findOne.mockReset());

  it("charges the list price when no sale exists", async () => {
    findOne.mockResolvedValue(null);
    expect(await resolveOrderPrice({ credits: 100, listPaise: 174900, now: NOW })).toEqual({
      credits: 100,
      listPaise: 174900,
      finalPaise: 174900,
    });
  });

  it("applies a running 20% sale to a pack (₹1,749 -> ₹1,399)", async () => {
    findOne.mockResolvedValue({ percent: 20, enabled: true });
    expect(await resolveOrderPrice({ credits: 100, listPaise: 174900, now: NOW })).toEqual({
      credits: 100,
      listPaise: 174900,
      finalPaise: 139900,
      discount: { percent: 20, discountPaise: 35000 },
    });
  });

  it("applies the sale to a 120-credit top-up (₹2,160 -> ₹1,728)", async () => {
    findOne.mockResolvedValue({ percent: 20, enabled: true });
    const price = await resolveOrderPrice({ credits: 120, listPaise: 216000, now: NOW });
    expect(price.finalPaise).toBe(172800);
  });

  it("ignores a sale that is switched off", async () => {
    findOne.mockResolvedValue({ percent: 20, enabled: false });
    expect((await resolveOrderPrice({ credits: 100, listPaise: 174900, now: NOW })).finalPaise).toBe(174900);
  });

  it("ignores a sale that has not started or has ended", async () => {
    findOne.mockResolvedValue({ percent: 20, enabled: true, startsAt: new Date(NOW.getTime() + HOUR) });
    expect((await resolveOrderPrice({ credits: 100, listPaise: 174900, now: NOW })).finalPaise).toBe(174900);
    findOne.mockResolvedValue({ percent: 20, enabled: true, endsAt: new Date(NOW.getTime() - HOUR) });
    expect((await resolveOrderPrice({ credits: 100, listPaise: 174900, now: NOW })).finalPaise).toBe(174900);
  });
});

describe("getActiveSale", () => {
  it("returns the percent and end time of a running sale", async () => {
    const endsAt = new Date(NOW.getTime() + HOUR);
    findOne.mockResolvedValue({ percent: 15, enabled: true, endsAt });
    expect(await getActiveSale(NOW)).toEqual({ percent: 15, endsAt });
  });
});
