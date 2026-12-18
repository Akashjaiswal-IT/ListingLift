/**
 * Sale price maths - SERVER COPY. apps/web/lib/discount-math.ts mirrors this for the top-up
 * slider; both test files share one EXPECTED table so the shown price always equals the charge.
 */

/** Allowed sale percentages: whole numbers 1-95 (95 keeps every price at ₹1 or more). */
export const MIN_SALE_PERCENT = 1;
export const MAX_SALE_PERCENT = 95;

/**
 * Price after `percent` off, in paise: rounded DOWN to a whole rupee (always in the buyer's
 * favour, and a clean amount) and never below ₹1, Razorpay's minimum order.
 */
export function applyPercentOff(listPaise: number, percent: number): number {
  const discountedRupees = Math.floor((listPaise * (100 - percent)) / 100 / 100);
  return Math.max(100, discountedRupees * 100);
}
