/**
 * Product categories — CLIENT COPY.
 *
 * The authoritative definitions (and validation) live in the backend:
 *   packages/services/category/category.ts
 * The web app can't import @repo/services (Node-only code), so the shapes the generate form sends
 * are mirrored here. If you change one, change both; the server rejects anything that doesn't match.
 */
export type ProductCategory = "general" | "clothing" | "jewellery" | "electronics";

export const MAX_FEATURES = 6;
export const MAX_FEATURE_CHARS = 60;

export interface ClothingDetails {
  modelGender: "female" | "male" | "unisex";
  ageGroup: "baby" | "kid" | "teen" | "adult" | "senior";
  modelSize: "slim" | "regular" | "plus";
  fit: "slim" | "regular" | "relaxed" | "oversized";
  garmentType?: string;
  occasion?: "everyday" | "office" | "festive" | "party" | "sports";
}

export interface JewelleryDetails {
  piece: "ring" | "necklace" | "pendant" | "earrings" | "bracelet" | "bangle" | "anklet" | "hair" | "set" | "other";
}

export interface ElectronicsDetails {
  features: string[];
}

export type CategoryDetails =
  | { category: "general" }
  | { category: "clothing"; clothing: ClothingDetails }
  | { category: "jewellery"; jewellery: JewelleryDetails }
  | { category: "electronics"; electronics: ElectronicsDetails };

export const DEFAULT_CLOTHING: ClothingDetails = {
  modelGender: "female",
  ageGroup: "adult",
  modelSize: "regular",
  fit: "regular",
};

export const DEFAULT_JEWELLERY: JewelleryDetails = { piece: "earrings" };

/** Minimum photos (mirrors minPhotosFor on the server): a clothing Kit needs front + back. */
export function minPhotosFor(category: ProductCategory, type: "listing_product" | "listing_kit"): number {
  return type === "listing_kit" && category === "clothing" ? 2 : 1;
}

/** Trimmed, non-empty features (what the server will keep). */
export function cleanFeatures(features: string[]): string[] {
  return features.map((f) => f.replace(/\s+/g, " ").trim()).filter(Boolean);
}

export type ShotLabelKey =
  | "white"
  | "white_back"
  | "white_angle"
  | "model_front"
  | "model_back"
  | "model_three_quarter"
  | "fabric_closeup"
  | "worn_closeup"
  | "worn_wide"
  | "on_fabric"
  | "feature_panel"
  | "front_back"
  | "styled"
  | "lifestyle";

/** The shots a seller will get, in order (mirrors planCategoryShots / planStudioShots on the server). */
export function plannedShots(
  category: ProductCategory,
  type: "listing_product" | "listing_kit",
  photoCount: number,
  featureCount = 3
): ShotLabelKey[] {
  if (category === "general") {
    if (type === "listing_product") return ["white", "styled"];
    const n = Math.min(Math.max(photoCount, 1) * 2, 6);
    const shots: ShotLabelKey[] = [];
    for (let i = 0; i < n; i++) shots.push(i < photoCount ? "white" : (i - photoCount) % 2 === 0 ? "styled" : "lifestyle");
    return shots;
  }
  if (category === "clothing") {
    return type === "listing_product"
      ? ["white", "model_front"]
      : ["white", "white_back", "model_front", "model_back", "model_three_quarter", "fabric_closeup"];
  }
  if (category === "jewellery") {
    return type === "listing_product"
      ? ["white", "worn_closeup"]
      : ["white", "white_angle", "worn_closeup", "worn_wide", "on_fabric", "on_fabric"];
  }
  if (type === "listing_product") return ["white", "feature_panel"];
  const panels = Math.max(1, Math.min(3, featureCount));
  const shots: ShotLabelKey[] = ["white", photoCount >= 2 ? "front_back" : "white_angle"];
  for (let i = 0; i < panels; i++) shots.push("feature_panel");
  for (let i = panels; i < 3; i++) shots.push("lifestyle");
  shots.push("lifestyle");
  return shots;
}
