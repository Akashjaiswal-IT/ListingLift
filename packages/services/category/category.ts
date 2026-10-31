import { z } from "zod";

/**
 * Product categories. The category decides WHICH shots a listing gets (planListingShots) and the
 * scene text per shot; every shot still runs the same generation pipeline (product lock, judge,
 * fix loop, refund). "general" is today's behaviour and the default for every old listing.
 */
export const PRODUCT_CATEGORIES = ["general", "clothing", "jewellery", "electronics"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const MAX_FEATURES = 6;
export const MAX_FEATURE_CHARS = 60;

const clothingSchema = z.object({
  modelGender: z.enum(["female", "male", "unisex"]),
  ageGroup: z.enum(["baby", "kid", "teen", "adult", "senior"]),
  modelSize: z.enum(["slim", "regular", "plus"]),
  fit: z.enum(["slim", "regular", "relaxed", "oversized"]),
  garmentType: z.string().trim().max(60).optional(),
  occasion: z.enum(["everyday", "office", "festive", "party", "sports"]).optional(),
});

const jewellerySchema = z.object({
  piece: z.enum(["ring", "necklace", "pendant", "earrings", "bracelet", "bangle", "anklet", "hair", "set", "other"]),
});

const electronicsSchema = z.object({
  // Blank entries are dropped first; then at least one seller-written feature is required,
  // because feature panels print only the seller's own words.
  features: z
    .array(z.string())
    .transform((list) => list.map((f) => f.replace(/\s+/g, " ").trim()).filter(Boolean))
    .pipe(
      z
        .array(z.string().max(MAX_FEATURE_CHARS, `Each feature can be at most ${MAX_FEATURE_CHARS} characters`))
        .min(1, "Add at least 1 feature")
        .max(MAX_FEATURES, `Add at most ${MAX_FEATURES} features`)
    ),
});

export type ClothingDetails = z.infer<typeof clothingSchema>;
export type JewelleryDetails = z.infer<typeof jewellerySchema>;
export type ElectronicsDetails = z.infer<typeof electronicsSchema>;

export const categoryDetailsSchema = z.discriminatedUnion("category", [
  z.object({ category: z.literal("general") }),
  z.object({ category: z.literal("clothing"), clothing: clothingSchema }),
  z.object({ category: z.literal("jewellery"), jewellery: jewellerySchema }),
  z.object({ category: z.literal("electronics"), electronics: electronicsSchema }),
]);

export type CategoryDetails = z.infer<typeof categoryDetailsSchema>;

/** Reads a stored listing's category details; anything missing or invalid is treated as general. */
export function readCategoryDetails(category: unknown, details: unknown): CategoryDetails {
  if (category === "general" || !category) return { category: "general" };
  const parsed = categoryDetailsSchema.safeParse({ ...(details as object | undefined), category });
  return parsed.success ? parsed.data : { category: "general" };
}

/** Minimum photos per listing type for a category (Kit clothing needs a front AND a back photo). */
export function minPhotosFor(category: ProductCategory, type: "listing_product" | "listing_kit"): number {
  if (type === "listing_kit" && category === "clothing") return 2;
  return 1;
}

export type ShotKind =
  | "studio_white"
  | "studio_premium"
  | "lifestyle"
  | "custom"
  | "model_front"
  | "model_back"
  | "model_three_quarter"
  | "fabric_closeup"
  | "worn_closeup"
  | "worn_wide"
  | "on_fabric"
  | "feature_panel"
  | "front_back_composite";

export interface ListingShot {
  kind: ShotKind;
  /** Photo used as the primary (viewpoint) reference. */
  sourceIndex: number;
  /** Distinguishes repeated kinds in one listing (2nd white angle, 2nd fabric, panel 1..3). */
  variant: number;
}

/** Shots on which the product is meant to be cropped, worn or small: no cut-off / box checks. */
export const SKIP_FRAMING_CHECKS: ReadonlySet<ShotKind> = new Set<ShotKind>([
  "model_front",
  "model_back",
  "model_three_quarter",
  "fabric_closeup",
  "worn_closeup",
  "worn_wide",
  "feature_panel",
]);

/** Shots where the product is worn: the judge compares only the garment / piece. */
export const ON_BODY_SHOTS: ReadonlySet<ShotKind> = new Set<ShotKind>([
  "model_front",
  "model_back",
  "model_three_quarter",
  "worn_closeup",
  "worn_wide",
]);

/**
 * Category shot lists. "general" is NOT planned here: the caller keeps using planStudioShots so
 * today's behaviour stays byte-for-byte identical. Every list starts with a pure-white studio_white.
 */
export function planCategoryShots(params: {
  category: Exclude<ProductCategory, "general">;
  type: "listing_product" | "listing_kit";
  photoCount: number;
  featureCount?: number;
}): ListingShot[] {
  const { category, type, photoCount } = params;
  const second = photoCount >= 2 ? 1 : 0;
  const shot = (kind: ShotKind, sourceIndex = 0, variant = 0): ListingShot => ({ kind, sourceIndex, variant });

  if (category === "clothing") {
    if (type === "listing_product") return [shot("studio_white"), shot("model_front")];
    return [
      shot("studio_white", 0),
      shot("studio_white", second, 1),
      shot("model_front", 0),
      shot("model_back", second),
      shot("model_three_quarter", 0),
      shot("fabric_closeup", 0),
    ];
  }

  if (category === "jewellery") {
    if (type === "listing_product") return [shot("studio_white"), shot("worn_closeup")];
    return [
      shot("studio_white", 0),
      shot("studio_white", second, 1),
      shot("worn_closeup", 0),
      shot("worn_wide", 0),
      shot("on_fabric", 0, 0),
      shot("on_fabric", 0, 1),
    ];
  }

  // electronics
  if (type === "listing_product") return [shot("studio_white"), shot("feature_panel")];
  const panels = Math.max(1, Math.min(3, params.featureCount ?? 3));
  const shots: ListingShot[] = [
    shot("studio_white", 0),
    photoCount >= 2 ? shot("front_back_composite", 1) : shot("studio_white", 0, 1),
  ];
  for (let i = 0; i < panels; i++) shots.push(shot("feature_panel", 0, i));
  // Fewer features than panels: the free slots become extra in-use shots in different settings.
  for (let i = panels; i < 3; i++) shots.push(shot("lifestyle", 0, i));
  shots.push(shot("lifestyle", 0, 0));
  return shots;
}

const WEARER: Record<ClothingDetails["ageGroup"], string> = {
  baby: "babies (0-2 years)",
  kid: "kids (3-12 years)",
  teen: "teens (13-17 years)",
  adult: "adults",
  senior: "seniors",
};

/** Facts the seller typed in the category form, for the listing copy (never the model's guesses). */
export function categoryCopyFacts(details: CategoryDetails): string[] {
  if (details.category === "electronics") return details.electronics.features;
  if (details.category === "clothing") {
    const c = details.clothing;
    const who = c.modelGender === "unisex" ? "unisex" : c.modelGender === "female" ? "women/girls" : "men/boys";
    return [
      ...(c.garmentType ? [`Garment: ${c.garmentType}`] : []),
      `Fit: ${c.fit}`,
      `Made for: ${who}, ${WEARER[c.ageGroup]}`,
      ...(c.occasion ? [`Occasion: ${c.occasion}`] : []),
    ];
  }
  if (details.category === "jewellery") return [`Jewellery type: ${details.jewellery.piece}`];
  return [];
}

/** Splits seller features across `panels` feature panels, keeping order (1-2 per panel). */
export function splitFeatures(features: string[], panels: number): string[][] {
  const count = Math.max(1, Math.min(panels, features.length));
  const out: string[][] = [];
  let start = 0;
  for (let i = 0; i < count; i++) {
    // Earlier panels take the extra feature when they don't divide evenly.
    const size = Math.ceil((features.length - start) / (count - i));
    out.push(features.slice(start, start + size));
    start += size;
  }
  return out.filter((group) => group.length > 0);
}
