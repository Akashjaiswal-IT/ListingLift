import { describe, it, expect, vi, beforeEach } from "vitest";

const { ordersCreate, paymentCreate, saleFindOne } = vi.hoisted(() => ({
  ordersCreate: vi.fn(),
  paymentCreate: vi.fn(),
  saleFindOne: vi.fn(),
}));

vi.mock("razorpay", () => ({
  default: class {
    orders = { create: ordersCreate };
  },
}));
vi.mock("@repo/database", () => ({
  Payment: { create: paymentCreate },
  SALE_OFFER_KEY: "site",
  SaleOffer: { findOne: () => ({ lean: () => saleFindOne() }) },
}));

import {
  createOrder,
  getTopupPricePaise,
  getPackDisplayName,
  TOPUP_MIN_CREDITS,
  TOPUP_MAX_CREDITS,
} from "../payment.service";

/**
 * This EXPECTED table MUST stay identical to the one in the web test
 * (apps/web/lib/topup-pricing.test.ts). If the server tiers change and the web
 * mirror isn't updated, one of the two files fails - the drift we want to catch.
 */
const EXPECTED: Array<{ credits: number; rupees: number }> = [
  { credits: 15, rupees: 315 },
  { credits: 39, rupees: 819 },
  { credits: 40, rupees: 780 },
  { credits: 45, rupees: 878 },
  { credits: 99, rupees: 1931 },
  { credits: 100, rupees: 1800 },
  { credits: 120, rupees: 2160 },
  { credits: 249, rupees: 4482 },
  { credits: 250, rupees: 4250 },
  { credits: 499, rupees: 8483 },
  { credits: 500, rupees: 8000 },
  { credits: 999, rupees: 15984 },
  { credits: 1000, rupees: 15500 },
  { credits: 1001, rupees: 15516 },
];

/**
 * Top-up charges during a sale. This table MUST stay identical in the server test
 * (packages/services/__tests__/topup.pricing.test.ts) and the web test (apps/web/lib/topup-pricing.test.ts).
 */
const EXPECTED_SALE: Array<{ credits: number; percent: number; rupees: number }> = [
  { credits: 15, percent: 20, rupees: 252 },
  { credits: 45, percent: 20, rupees: 702 },
  { credits: 120, percent: 20, rupees: 1728 },
  { credits: 220, percent: 20, rupees: 3168 },
  { credits: 1000, percent: 20, rupees: 12400 },
  { credits: 999, percent: 15, rupees: 13586 },
];

describe("getTopupPricePaise", () => {
  for (const row of EXPECTED) {
    it(`quotes ₹${row.rupees} for ${row.credits} credits`, () => {
      expect(getTopupPricePaise(row.credits)).toBe(row.rupees * 100);
    });
  }

  it("keeps the 15 - 2000 limits (15 so a top-up is never a cheaper way to buy the small packs)", () => {
    expect(TOPUP_MIN_CREDITS).toBe(15);
    expect(TOPUP_MAX_CREDITS).toBe(2000);
  });
});

describe("createOrder (custom top-up)", () => {
  beforeEach(() => {
    ordersCreate.mockReset();
    paymentCreate.mockReset();
    ordersCreate.mockResolvedValue({ id: "order_test_1" });
    paymentCreate.mockResolvedValue({});
    saleFindOne.mockReset();
    saleFindOne.mockResolvedValue(null);
  });

  it("charges exactly qty x tier price and records the same credits", async () => {
    const order = await createOrder({ userId: "u1", packId: "topup", topupQuantity: 220 });

    expect(order.amountPaise).toBe(220 * 1800);
    expect(order.credits).toBe(220);
    expect(ordersCreate.mock.calls[0]![0].amount).toBe(220 * 1800);
    expect(paymentCreate.mock.calls[0]![0]).toMatchObject({
      packId: "topup",
      creditsPurchased: 220,
      topupQuantity: 220,
      amountPaise: 220 * 1800,
    });
  });

  it("accepts the 2000 maximum and the 15 minimum", async () => {
    expect((await createOrder({ userId: "u1", packId: "topup", topupQuantity: 2000 })).credits).toBe(2000);
    expect((await createOrder({ userId: "u1", packId: "topup", topupQuantity: 15 })).credits).toBe(15);
  });

  for (const bad of [2001, 14, 10, 15.5, 0, -5, NaN, undefined]) {
    it(`rejects ${String(bad)} without calling Razorpay or saving anything`, async () => {
      await expect(
        createOrder({ userId: "u1", packId: "topup", topupQuantity: bad as number })
      ).rejects.toThrow(/between 15 and 2000/);
      expect(ordersCreate).not.toHaveBeenCalled();
      expect(paymentCreate).not.toHaveBeenCalled();
    });
  }

  it("charges named packs from the pack table", async () => {
    const order = await createOrder({ userId: "u1", packId: "pro" });
    expect(order.amountPaise).toBe(419900);
    expect(order.credits).toBe(250);
    expect(paymentCreate.mock.calls[0]![0]).toMatchObject({ packId: "pro", creditsPurchased: 250, amountPaise: 419900 });
  });

  it("charges the new 5-credit mini pack ₹109", async () => {
    const order = await createOrder({ userId: "u1", packId: "mini" });
    expect(order.amountPaise).toBe(10900);
    expect(order.credits).toBe(5);
  });

  it("charges the sale price during a 20% sale and records the discount", async () => {
    saleFindOne.mockResolvedValue({ percent: 20, enabled: true });
    const order = await createOrder({ userId: "u1", packId: "standard" });
    expect(order.amountPaise).toBe(139900);
    expect(order.discountPercent).toBe(20);
    expect(ordersCreate.mock.calls[0]![0].amount).toBe(139900);
    expect(paymentCreate.mock.calls[0]![0]).toMatchObject({
      packId: "standard",
      creditsPurchased: 100,
      amountPaise: 139900,
      listAmountPaise: 174900,
      discountPercent: 20,
      discountPaise: 35000,
    });
  });

  for (const row of EXPECTED_SALE) {
    it(`top-up of ${row.credits} at ${row.percent}% off charges ₹${row.rupees}`, async () => {
      saleFindOne.mockResolvedValue({ percent: row.percent, enabled: true });
      const order = await createOrder({ userId: "u1", packId: "topup", topupQuantity: row.credits });
      expect(order.amountPaise).toBe(row.rupees * 100);
    });
  }

  it("applies the sale to custom top-ups too", async () => {
    saleFindOne.mockResolvedValue({ percent: 20, enabled: true });
    const order = await createOrder({ userId: "u1", packId: "topup", topupQuantity: 120 });
    expect(order.amountPaise).toBe(172800);
    expect(order.credits).toBe(120);
  });

  it("records no discount fields when no sale is running", async () => {
    const order = await createOrder({ userId: "u1", packId: "standard" });
    expect(order.amountPaise).toBe(174900);
    expect(order.discountPercent).toBeNull();
    const saved = paymentCreate.mock.calls[0]![0];
    expect(saved.listAmountPaise).toBeUndefined();
    expect(saved.discountPercent).toBeUndefined();
  });

  it("rejects an unknown pack without calling Razorpay", async () => {
    await expect(createOrder({ userId: "u1", packId: "business_m" })).rejects.toThrow(/Invalid pack/);
    expect(ordersCreate).not.toHaveBeenCalled();
  });
});

describe("getPackDisplayName", () => {
  it("names custom top-ups and keeps named packs", () => {
    expect(getPackDisplayName("topup", 220)).toBe("Custom top-up (220 credits)");
    expect(getPackDisplayName("pro", 200)).toBe("PRO pack (200 credits)");
  });
});
