import { describe, it, expect, vi, beforeEach } from "vitest";

const getActiveSale = vi.fn();

vi.mock("@repo/database", () => ({ User: {} }));
vi.mock("@repo/services", async () => {
  const discount = await vi.importActual<typeof import("../../services/pricing/discount")>("../../services/pricing/discount");
  return {
    getCreditPacks: () => [
      { id: "mini", name: "Try Pack", credits: 5, priceRupees: 109, amountPaise: 10900, perCreditRupees: 21.8 },
      { id: "standard", name: "Merchant Pro", credits: 100, priceRupees: 1749, amountPaise: 174900, perCreditRupees: 17.49 },
    ],
    getActiveSale: (...a: unknown[]) => getActiveSale(...a),
    applyPercentOff: discount.applyPercentOff,
    captureServerException: vi.fn(),
  };
});

import { creditsRouter } from "../server/routes/credits/route";

const caller = () => creditsRouter.createCaller({ clerkUserId: null, user: null, auth: null } as any);

describe("credits.getPacks", () => {
  beforeEach(() => getActiveSale.mockReset());

  it("returns normal prices and no sale when none is running", async () => {
    getActiveSale.mockResolvedValue(null);
    const res = await caller().getPacks();
    expect(res.sale).toBeNull();
    expect(res.packs[1]).not.toHaveProperty("salePriceRupees");
    expect(res.packs[1]!.priceRupees).toBe(1749);
  });

  it("adds the sale and per-pack sale prices during a 20% sale", async () => {
    const endsAt = new Date("2026-12-31T18:30:00Z");
    getActiveSale.mockResolvedValue({ percent: 20, endsAt });
    const res = await caller().getPacks();
    expect(res.sale).toEqual({ percent: 20, endsAt });
    expect(res.packs[1]).toMatchObject({ priceRupees: 1749, salePriceRupees: 1399, salePerCreditRupees: 13.99 });
    expect(res.packs[0]).toMatchObject({ priceRupees: 109, salePriceRupees: 87 });
  });
});
