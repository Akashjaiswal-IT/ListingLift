import { describe, it, expect } from "vitest";
import {
  getTopupPriceRupees,
  getTopupChargeRupees,
  CUSTOM_SLIDER_MIN,
  CUSTOM_SLIDER_MAX,
  CUSTOM_SLIDER_STEP,
} from "./topup-pricing";

/**
 * This EXPECTED table MUST stay identical to the one in the backend test
 * (packages/services/__tests__/topup.pricing.test.ts). If the server tiers
 * change and lib/topup-pricing.ts isn't updated, one of the two fails.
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

describe("web top-up pricing mirror", () => {
  for (const row of EXPECTED) {
    it(`quotes ₹${row.rupees} for ${row.credits} credits`, () => {
      expect(getTopupPriceRupees(row.credits)).toBe(row.rupees);
    });
  }

  it("keeps the slider at 15 - 1,000 in steps of 5", () => {
    expect(CUSTOM_SLIDER_MIN).toBe(15);
    expect(CUSTOM_SLIDER_MAX).toBe(1000);
    expect(CUSTOM_SLIDER_STEP).toBe(5);
  });

  it("the slider can reach every tier boundary and its default of 220", () => {
    for (const qty of [40, 100, 250, 500, 1000, 220]) {
      expect((qty - CUSTOM_SLIDER_MIN) % CUSTOM_SLIDER_STEP).toBe(0);
    }
  });

  it("quotes 220 credits (the slider default) at ₹3,960", () => {
    expect(getTopupPriceRupees(220)).toBe(3960);
  });
});

describe("web top-up charge during a sale", () => {
  for (const row of EXPECTED_SALE) {
    it(`${row.credits} credits at ${row.percent}% off -> ₹${row.rupees}`, () => {
      expect(getTopupChargeRupees(row.credits, row.percent)).toBe(row.rupees);
    });
  }

  it("charges the list price when no sale runs", () => {
    expect(getTopupChargeRupees(120, null)).toBe(2160);
  });
});
