/**
 * Custom top-up pricing — CLIENT COPY.
 *
 * The authoritative version lives in the backend:
 *   packages/services/payment.service.ts -> getTopupPricePaise()
 *
 * The tiers are duplicated on purpose; the EXPECTED table in
 * topup-pricing.test.ts must match packages/services/__tests__/topup.pricing.test.ts
 * so the price shown here always equals what the server charges.
 */

import { applyPercentOff } from "./discount-math";

// The slider is narrower than the server limit (15 - 2,000 credits per order).
// Step 5 from 15 lands exactly on every tier boundary (40, 100, 250, 500, 1000).
export const CUSTOM_SLIDER_MIN = 15;
export const CUSTOM_SLIDER_MAX = 1000;
export const CUSTOM_SLIDER_STEP = 5;

function perCreditPaise(qty: number): number {
  if (qty >= 1000) return 1550;
  if (qty >= 500) return 1600;
  if (qty >= 250) return 1700;
  if (qty >= 100) return 1800;
  if (qty >= 40) return 1950;
  return 2100;
}

/**
 * What the buyer actually pays for `qty` credits, with the running sale (if any) applied the
 * same way the server applies it to the order.
 */
export function getTopupChargeRupees(qty: number, salePercent?: number | null): number {
  const list = getTopupPriceRupees(qty);
  return salePercent ? applyPercentOff(list * 100, salePercent) / 100 : list;
}

/** Total price in rupees for a custom top-up of `qty` credits, rounded up to a whole rupee (as the server does). */
export function getTopupPriceRupees(qty: number): number {
  return Math.ceil((qty * perCreditPaise(qty)) / 100);
}
