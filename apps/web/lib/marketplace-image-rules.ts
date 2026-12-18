/**
 * Main-image rules per marketplace, used by the free photo checker.
 *
 * LAST VERIFIED: 2026-12-01. Revisit every few months - marketplaces change these.
 * - Amazon India: pure white background (RGB 255), product fills ~85% of the frame, at least
 *   1000px on the longest side for zoom, max 10MB (Amazon seller blog "How to do product photography
 *   for Amazon", sell.amazon.in; Seller Central image guidelines).
 * - Flipkart: pure white background for the main image, product ~85% of the frame, at least
 *   1000x1000px, JPEG only (Flipkart image guidelines as documented for listing integrations, e.g.
 *   Fynd's Flipkart image guidelines). No published file-size limit, so none is checked.
 * - Meesho: guidelines live inside the Supplier Panel (behind login), so these are practitioner
 *   consensus, not official: square 1:1, at least 1000x1000px (1080 is common), clean light
 *   background. White is recommended, not required.
 */

export type MarketplaceId = "amazon" | "flipkart" | "meesho";

export interface MarketplaceImageRule {
  id: MarketplaceId;
  name: string;
  /** URL slug of its checker page: /tools/<slug>. */
  slug: string;
  /** Minimum length of the longest side, in pixels. */
  minLongestEdge: number;
  /** Square side of the free resized download. */
  exportSide: number;
  /** A pure white background is a listing requirement (true) or only recommended (false). */
  whiteBackgroundRequired: boolean;
  /** Share of the frame the product should fill (longest side of the product / of the image). */
  minFill: number;
  /** The image must be square (1:1). */
  squareRequired: boolean;
  /** Largest accepted file, or null when the marketplace publishes no limit. */
  maxFileBytes: number | null;
  /** Only JPEG files are accepted. */
  jpegOnly: boolean;
  /** Whether these rules are official, or practitioner consensus (no public source). */
  source: "official" | "consensus";
}

export const MARKETPLACE_IMAGE_RULES: Record<MarketplaceId, MarketplaceImageRule> = {
  amazon: {
    id: "amazon",
    name: "Amazon",
    slug: "amazon-image-checker",
    minLongestEdge: 1000,
    exportSide: 2000,
    whiteBackgroundRequired: true,
    minFill: 0.85,
    squareRequired: false,
    maxFileBytes: 10 * 1024 * 1024,
    jpegOnly: false,
    source: "official",
  },
  flipkart: {
    id: "flipkart",
    name: "Flipkart",
    slug: "flipkart-image-checker",
    minLongestEdge: 1000,
    exportSide: 1500,
    whiteBackgroundRequired: true,
    minFill: 0.85,
    squareRequired: false,
    maxFileBytes: null,
    jpegOnly: true,
    source: "official",
  },
  meesho: {
    id: "meesho",
    name: "Meesho",
    slug: "meesho-image-checker",
    minLongestEdge: 1000,
    exportSide: 1080,
    whiteBackgroundRequired: false,
    minFill: 0.8,
    squareRequired: true,
    maxFileBytes: null,
    jpegOnly: false,
    source: "consensus",
  },
};

export const MARKETPLACES: MarketplaceImageRule[] = Object.values(MARKETPLACE_IMAGE_RULES);

export function ruleForSlug(slug: string): MarketplaceImageRule | undefined {
  return MARKETPLACES.find((r) => r.slug === slug);
}
