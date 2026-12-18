import { describe, it, expect, vi } from "vitest";

vi.mock("razorpay", () => ({ default: class {} }));
vi.mock("@repo/database", () => ({ Payment: {}, User: {}, CreditLedger: {}, SaleOffer: {}, SALE_OFFER_KEY: "site" }));

import { CREDIT_PACKS, getTopupPricePaise, TOPUP_MIN_CREDITS } from "../payment.service";
import { TRIAL_CREDITS, calculateGenerationCredits, RE_EDIT_CREDIT_COST } from "../credit.service";

/**
 * The landing page shows four packs (trial, starter, standard, pro) from a client copy
 * (apps/web/lib/credit-packs.ts). This table MUST stay identical to the one in
 * apps/web/lib/credit-packs.test.ts so the landing page never advertises a price
 * different from what Razorpay charges.
 */
const EXPECTED_LANDING = [
  { id: "trial", credits: 15, priceRupees: 299, perCreditRupees: 19.93 },
  { id: "starter", credits: 40, priceRupees: 749, perCreditRupees: 18.73 },
  { id: "standard", credits: 100, priceRupees: 1749, perCreditRupees: 17.49 },
  { id: "pro", credits: 250, priceRupees: 4199, perCreditRupees: 16.8 },
];

/** The full Option A price list (Dec 2026). */
const EXPECTED_PACKS = [
  { id: "mini", credits: 5, priceRupees: 109 },
  { id: "trial", credits: 15, priceRupees: 299 },
  { id: "starter", credits: 40, priceRupees: 749 },
  { id: "standard", credits: 100, priceRupees: 1749 },
  { id: "pro", credits: 250, priceRupees: 4199 },
  { id: "business_s", credits: 500, priceRupees: 7899 },
  { id: "business_l", credits: 1000, priceRupees: 15199 },
];

// Worst case: every image needs a second Gemini call (~₹11 per credit) plus the 2.36% Razorpay fee.
// Option A keeps the worst-case margin before GST at or above 25% on every pack.
const WORST_AI_COST_PER_CREDIT_RUPEES = 11;
const RAZORPAY_FEE = 0.0236;
const MIN_WORST_CASE_MARGIN = 0.25;

describe("credit packs", () => {
  it("keeps the stable pack ids (stored on Payment records and Razorpay notes)", () => {
    expect(CREDIT_PACKS.map((p) => p.id)).toEqual(["mini", "trial", "starter", "standard", "pro", "business_s", "business_l"]);
  });

  it("charges the Option A prices", () => {
    expect(CREDIT_PACKS.map(({ id, credits, priceRupees }) => ({ id, credits, priceRupees }))).toEqual(EXPECTED_PACKS);
  });

  it("matches the landing-page copy for the four landing packs", () => {
    const landingIds = EXPECTED_LANDING.map((p) => p.id);
    expect(
      CREDIT_PACKS.filter((p) => landingIds.includes(p.id)).map(({ id, credits, priceRupees, perCreditRupees }) => ({ id, credits, priceRupees, perCreditRupees }))
    ).toEqual(EXPECTED_LANDING);
  });

  for (const pack of CREDIT_PACKS) {
    it(`${pack.id}: charge, display price and per-credit figure agree`, () => {
      expect(pack.amountPaise).toBe(pack.priceRupees * 100);
      expect(Number.isInteger(pack.amountPaise)).toBe(true);
      expect(pack.perCreditRupees).toBe(Math.round((pack.priceRupees / pack.credits) * 100) / 100);
    });

    it(`${pack.id}: keeps a worst-case margin of at least 25%`, () => {
      const price = pack.priceRupees;
      const margin = (price * (1 - RAZORPAY_FEE) - pack.credits * WORST_AI_COST_PER_CREDIT_RUPEES) / price;
      expect(margin).toBeGreaterThanOrEqual(MIN_WORST_CASE_MARGIN);
    });

    it(`${pack.id}: is never more expensive than buying the same credits as a top-up`, () => {
      // Packs below the top-up minimum (mini) can't be bought as a top-up at all.
      if (pack.credits < TOPUP_MIN_CREDITS) return;
      expect(pack.amountPaise).toBeLessThanOrEqual(getTopupPricePaise(pack.credits));
    });
  }

  it("bigger packs are cheaper per credit", () => {
    const perCredit = CREDIT_PACKS.map((p) => p.amountPaise / p.credits);
    for (let i = 1; i < perCredit.length; i++) expect(perCredit[i]!).toBeLessThan(perCredit[i - 1]!);
  });

  it("the smallest custom top-up costs at least as much as the 15-credit pack", () => {
    const fifteen = CREDIT_PACKS.find((p) => p.credits === TOPUP_MIN_CREDITS)!;
    expect(getTopupPricePaise(TOPUP_MIN_CREDITS)).toBeGreaterThanOrEqual(fifteen.amountPaise);
  });
});

describe("free trial", () => {
  it("gives 3 credits: exactly one Quick listing plus one re-edit", () => {
    expect(TRIAL_CREDITS).toBe(3);
    expect(calculateGenerationCredits("listing_product", 1) + RE_EDIT_CREDIT_COST).toBe(TRIAL_CREDITS);
  });
});
