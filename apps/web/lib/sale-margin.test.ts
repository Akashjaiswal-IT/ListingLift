import { describe, it, expect } from "vitest";
import { saleMarginTable } from "./sale-margin";

const PACKS = [
  { id: "mini", credits: 5, priceRupees: 109 },
  { id: "standard", credits: 100, priceRupees: 1749 },
  { id: "business_l", credits: 1000, priceRupees: 15199 },
];

describe("saleMarginTable", () => {
  it("flags business_l at 30% off (~₹10.64 per credit)", () => {
    const row = saleMarginTable(PACKS, 30).find((r) => r.id === "business_l")!;
    expect(row.saleRupees).toBe(10639);
    expect(row.perCreditRupees).toBeCloseTo(10.64, 2);
    expect(row.belowSafe).toBe(true);
    expect(row.worstMargin).toBeLessThan(0);
  });

  it("does not warn at 10% off", () => {
    expect(saleMarginTable(PACKS, 10).some((r) => r.belowSafe)).toBe(false);
  });

  it("matches the server rounding (₹1,749 at 20% -> ₹1,399)", () => {
    expect(saleMarginTable(PACKS, 20).find((r) => r.id === "standard")!.saleRupees).toBe(1399);
  });

  it("keeps the Option A worst-case margin of ~25% on business_l with no sale", () => {
    // 1% is the smallest allowed sale; margin is still close to the 25% design floor.
    const row = saleMarginTable(PACKS, 1).find((r) => r.id === "business_l")!;
    expect(row.worstMargin).toBeGreaterThan(0.24);
  });
});
