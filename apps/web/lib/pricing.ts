/**
 * Credit pricing — CLIENT COPY.
 *
 * The authoritative version lives in the backend:
 *   packages/services/credit.service.ts -> calculateGenerationCredits()
 *
 * The server is always the one that actually charges, so it is the source of
 * truth. This mirror exists only so the UI can show the correct number BEFORE
 * calling the server. If you change the rules, change BOTH places. (We can't
 * import the server function directly because @repo/services pulls in Mongoose
 * and other Node-only code that must not end up in the browser bundle.)
 *
 * Previously the UI hard-coded "5 photos = 6 credits" while the server charged
 * 7, so users were quoted the wrong price. Keeping the formula here, in one
 * named function, prevents that drift.
 */
export const RE_EDIT_CREDIT_COST = 1;

export type QualityMode = "standard" | "pro";

// Pro upgrades each main white image (2K + up to 3 attempts + extra thinking): Quick Pro is +2, a Kit adds one per photo (clamped 1..5).
// Category kits (clothing / jewellery / electronics): fixed 6 shots, 7 credits, Pro +2 flat.
export const CATEGORY_KIT_CREDITS = 7;
export const CATEGORY_KIT_PRO_SURCHARGE = 2;

export type PricedCategory = "general" | "clothing" | "jewellery" | "electronics";

export function calculateProQualitySurcharge(
  type: "listing_product" | "listing_kit",
  imageCount: number,
  category: PricedCategory = "general"
): number {
  if (type === "listing_product") return 2;
  if (category !== "general") return CATEGORY_KIT_PRO_SURCHARGE;
  return Math.min(5, Math.max(1, imageCount));
}

export function calculateGenerationCredits(
  type: "listing_product" | "listing_kit",
  imageCount: number,
  qualityMode: QualityMode = "standard",
  category: PricedCategory = "general"
): number {
  const surcharge = qualityMode === "pro" ? calculateProQualitySurcharge(type, imageCount, category) : 0;
  if (type === "listing_product") return 2 + surcharge; // Quick Generate
  if (category !== "general") return CATEGORY_KIT_CREDITS + surcharge;
  if (imageCount <= 2) return 5 + surcharge;
  if (imageCount <= 4) return 6 + surcharge; // 3-4 photos: 6 studio images
  return 7 + surcharge; // 5 photos
}

/**
 * What a pack of `credits` makes, in results instead of credits: full category kits (clothing,
 * jewellery, electronics - the 7-credit kit) or Quick photos. Derived from the same prices as above,
 * so the landing page's "₹499 = 2 full listing kits or 7 quick photos" stays right if prices change.
 */
export function packOutcome(credits: number): { kits: number; quick: number } {
  const kit = calculateGenerationCredits("listing_kit", 1, "standard", "clothing");
  const quick = calculateGenerationCredits("listing_product", 1);
  return { kits: Math.floor(credits / kit), quick: Math.floor(credits / quick) };
}
