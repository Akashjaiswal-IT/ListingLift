import { applyPercentOff } from "./discount-math";

/**
 * Worst-case cost assumptions behind the admin sale warning (Dec 2026 prices):
 * every image needs a second Gemini call (~₹11 of AI per credit) and Razorpay keeps 2% + 18% GST.
 * Below ₹12 per credit a heavy user can cost more than they paid, so the admin is warned (not blocked).
 */
export const WORST_AI_COST_PER_CREDIT_RUPEES = 11;
export const PAYMENT_FEE_RATE = 0.0236;
export const MIN_SAFE_PER_CREDIT_RUPEES = 12;

export interface SaleMarginRow {
  id: string;
  credits: number;
  listRupees: number;
  saleRupees: number;
  perCreditRupees: number;
  /** Worst-case margin as a fraction of the sale price (can be negative). */
  worstMargin: number;
  belowSafe: boolean;
}

/** What a `percent` sale does to each pack: new price, price per credit and worst-case margin. */
export function saleMarginTable(
  packs: Array<{ id: string; credits: number; priceRupees: number }>,
  percent: number,
): SaleMarginRow[] {
  return packs.map((p) => {
    const saleRupees = applyPercentOff(p.priceRupees * 100, percent) / 100;
    const perCreditRupees = saleRupees / p.credits;
    const worstMargin =
      (saleRupees * (1 - PAYMENT_FEE_RATE) - p.credits * WORST_AI_COST_PER_CREDIT_RUPEES) / saleRupees;
    return {
      id: p.id,
      credits: p.credits,
      listRupees: p.priceRupees,
      saleRupees,
      perCreditRupees,
      worstMargin,
      belowSafe: perCreditRupees < MIN_SAFE_PER_CREDIT_RUPEES,
    };
  });
}
