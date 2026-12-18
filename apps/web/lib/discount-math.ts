/**
 * Sale price maths - CLIENT COPY of packages/services/pricing/discount.ts (used by the top-up
 * slider). discount-math.test.ts shares its EXPECTED table with the server test.
 */

/** Price after `percent` off, in paise: rounded down to a whole rupee, never below ₹1. */
export function applyPercentOff(listPaise: number, percent: number): number {
  const discountedRupees = Math.floor((listPaise * (100 - percent)) / 100 / 100);
  return Math.max(100, discountedRupees * 100);
}
