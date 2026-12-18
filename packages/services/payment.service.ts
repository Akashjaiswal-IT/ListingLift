import Razorpay from "razorpay";
import crypto from "crypto";
import { Payment } from "@repo/database";
import { Types } from "mongoose";
import { resolveOrderPrice } from "./discount.service";

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  priceRupees: number;
  amountPaise: number;
  perCreditRupees: number;
  savingsPercent?: number;
  badge?: string;
  isPopular?: boolean;
}

// Pack ids are stable (stored on Payment records and Razorpay notes) - only change prices/credits.
// The landing page mirrors trial/starter/standard/pro in apps/web/lib/credit-packs.ts; the parity tests keep them equal.
// Pricing rule ("Option A", Dec 2026): worst-case margin (₹11 AI cost per credit + 2.36% Razorpay fee, before GST)
// is about 45% on the smallest pack falling to 25% on the largest - so no pack goes below ~₹15/credit.
export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "mini",
    name: "Try Pack",
    credits: 5,
    priceRupees: 109,
    amountPaise: 10900,
    perCreditRupees: 21.80,
    badge: "Try It",
  },
  {
    id: "trial",
    name: "Studio Kickstart",
    credits: 15,
    priceRupees: 299,
    amountPaise: 29900,
    perCreditRupees: 19.93,
    savingsPercent: 8,
    badge: "First Purchase",
  },
  {
    id: "starter",
    name: "Growth Seller",
    credits: 40,
    priceRupees: 749,
    amountPaise: 74900,
    perCreditRupees: 18.73,
    savingsPercent: 14,
    badge: "Starter Studio",
  },
  {
    id: "standard",
    name: "Merchant Pro",
    credits: 100,
    priceRupees: 1749,
    amountPaise: 174900,
    perCreditRupees: 17.49,
    savingsPercent: 19,
    isPopular: true,
    badge: "Most Popular",
  },
  {
    id: "pro",
    name: "Brand Studio",
    credits: 250,
    priceRupees: 4199,
    amountPaise: 419900,
    perCreditRupees: 16.80,
    savingsPercent: 22,
    badge: "Best Value",
  },
  {
    id: "business_s",
    name: "Business Studio",
    credits: 500,
    priceRupees: 7899,
    amountPaise: 789900,
    perCreditRupees: 15.80,
    savingsPercent: 27,
  },
  {
    id: "business_l",
    name: "Agency Bulk",
    credits: 1000,
    priceRupees: 15199,
    amountPaise: 1519900,
    perCreditRupees: 15.20,
    savingsPercent: 30,
  },
];

// Custom top-up limits. The UI slider is narrower (15-1,000) but the server accepts up to 2,000.
// The minimum is 15 so a top-up is never a cheaper way to buy the small packs.
export const TOPUP_MIN_CREDITS = 15;
export const TOPUP_MAX_CREDITS = 2000;

/**
 * Price per credit (in paise) for a custom top-up of `qty` credits. Each tier is just above the
 * matching pack, so a pack is always the better deal.
 * The web app mirrors this table in apps/web/lib/topup-pricing.ts - keep both
 * (and their tests) identical so the quote always equals the charge.
 */
function getTopupPerCreditPaise(qty: number): number {
  if (qty >= 1000) return 1550; // ₹15.50
  if (qty >= 500) return 1600; // ₹16
  if (qty >= 250) return 1700; // ₹17
  if (qty >= 100) return 1800; // ₹18
  if (qty >= 40) return 1950; // ₹19.50
  return 2100; // ₹21
}

/**
 * Total price in paise for a custom top-up of `qty` credits, rounded UP to a whole rupee
 * (the ₹19.50 and ₹15.50 tiers would otherwise give totals like ₹877.50).
 */
export function getTopupPricePaise(qty: number): number {
  return Math.ceil((qty * getTopupPerCreditPaise(qty)) / 100) * 100;
}

/** Human-readable pack name for receipts, ledger entries and payment lists. */
export function getPackDisplayName(packId: string, credits: number): string {
  return packId === "topup"
    ? `Custom top-up (${credits} credits)`
    : `${packId.toUpperCase()} pack (${credits} credits)`;
}

/**
 * Read a required Razorpay credential. In PRODUCTION a missing value throws
 * immediately — a silent placeholder would create real orders / verify
 * signatures against the wrong secret, which fails confusingly or, worse,
 * mis-handles money. In dev/test we keep a placeholder so the app still boots
 * without real keys.
 */
function requireRazorpayEnv(name: "RAZORPAY_KEY_ID" | "RAZORPAY_KEY_SECRET"): string {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error(`[config] ${name} is not configured`);
  }
  return name === "RAZORPAY_KEY_ID" ? "rzp_test_placeholder" : "rzp_secret_placeholder";
}

function getRazorpayClient(): Razorpay {
  return new Razorpay({
    key_id: requireRazorpayEnv("RAZORPAY_KEY_ID"),
    key_secret: requireRazorpayEnv("RAZORPAY_KEY_SECRET"),
  });
}

export function getCreditPacks(): CreditPack[] {
  return CREDIT_PACKS;
}

export function getPackById(packId: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.id === packId);
}

export async function createOrder(params: {
  userId: Types.ObjectId | string;
  packId: string;
  topupQuantity?: number;
  legalPolicyVersion?: string;
}): Promise<{
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  razorpayKey: string;
  packId: string;
  credits: number;
  /** Sale percentage applied to this order, or null when there was no sale. */
  discountPercent: number | null;
}> {
  const { userId, packId, topupQuantity, legalPolicyVersion } = params;

  let amountPaise = 0;
  let credits = 0;

  if (packId === "topup") {
    // Never silently change what the customer asked to buy: reject anything outside the limits.
    if (
      typeof topupQuantity !== "number" ||
      !Number.isInteger(topupQuantity) ||
      topupQuantity < TOPUP_MIN_CREDITS ||
      topupQuantity > TOPUP_MAX_CREDITS
    ) {
      throw new Error(
        `Custom top-up must be a whole number of credits between ${TOPUP_MIN_CREDITS} and ${TOPUP_MAX_CREDITS}.`,
      );
    }
    credits = topupQuantity;
    amountPaise = getTopupPricePaise(topupQuantity);
  } else {
    const pack = getPackById(packId);
    if (!pack) {
      throw new Error(`Invalid pack ID: ${packId}`);
    }
    credits = pack.credits;
    amountPaise = pack.amountPaise;
  }

  // Apply the site-wide sale, if one is running. The price is fixed here, on the order.
  const price = await resolveOrderPrice({ credits, listPaise: amountPaise });
  amountPaise = price.finalPaise;

  const razorpay = getRazorpayClient();
  const options = {
    amount: amountPaise,
    currency: "INR",
    receipt: `rcpt_${Date.now()}_${String(userId).slice(-4)}`,
    notes: {
      userId: String(userId),
      packId,
      credits: String(credits),
    },
  };

  const order = await razorpay.orders.create(options);

  // Record payment in MongoDB with status: "created"
  await Payment.create({
    userId,
    razorpayOrderId: order.id,
    status: "created",
    amountPaise,
    currency: "INR",
    packId,
    creditsPurchased: credits,
    topupQuantity: packId === "topup" ? topupQuantity : undefined,
    ...(price.discount
      ? {
          listAmountPaise: price.listPaise,
          discountPercent: price.discount.percent,
          discountPaise: price.discount.discountPaise,
        }
      : {}),
    legalPolicyVersion,
    legalAcceptedAt: legalPolicyVersion ? new Date() : undefined,
    razorpayMetadata: order,
  });

  return {
    razorpayOrderId: order.id,
    amountPaise,
    currency: "INR",
    razorpayKey: requireRazorpayEnv("RAZORPAY_KEY_ID"),
    packId,
    credits,
    discountPercent: price.discount?.percent ?? null,
  };
}

export function verifyPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = params;
  const secret = requireRazorpayEnv("RAZORPAY_KEY_SECRET");

  const generatedSignature = crypto
    .createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  // Constant-time comparison. A normal `===` returns as soon as it hits the
  // first differing character, so an attacker can measure response time to
  // discover the signature one character at a time. timingSafeEqual always
  // compares the whole buffer. Lengths must match first (it throws otherwise).
  const a = Buffer.from(generatedSignature, "utf8");
  const b = Buffer.from(razorpaySignature || "", "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
