import { describe, expect, it } from "vitest";
import {
  categoryDetailsSchema,
  minPhotosFor,
  planCategoryShots,
  readCategoryDetails,
  splitFeatures,
} from "../category/category";

describe("planCategoryShots", () => {
  const categories = ["clothing", "jewellery", "electronics"] as const;

  for (const category of categories) {
    it(`${category} Quick makes 2 shots starting with the white shot`, () => {
      const shots = planCategoryShots({ category, type: "listing_product", photoCount: 1, featureCount: 2 });
      expect(shots).toHaveLength(2);
      expect(shots[0]!.kind).toBe("studio_white");
    });

    for (const photoCount of [1, 2, 3, 4, 5]) {
      it(`${category} Kit with ${photoCount} photo(s) makes 6 shots starting with white`, () => {
        const shots = planCategoryShots({ category, type: "listing_kit", photoCount, featureCount: 3 });
        expect(shots).toHaveLength(6);
        expect(shots[0]!.kind).toBe("studio_white");
        for (const s of shots) expect(s.sourceIndex).toBeLessThan(photoCount);
      });
    }
  }

  it("clothing Kit uses the back photo for the back views", () => {
    const shots = planCategoryShots({ category: "clothing", type: "listing_kit", photoCount: 2 });
    expect(shots.map((s) => s.kind)).toEqual([
      "studio_white",
      "studio_white",
      "model_front",
      "model_back",
      "model_three_quarter",
      "fabric_closeup",
    ]);
    expect(shots[1]!.sourceIndex).toBe(1);
    expect(shots[3]!.sourceIndex).toBe(1);
  });

  it("electronics Kit makes a front+back composite only when a 2nd photo exists", () => {
    expect(planCategoryShots({ category: "electronics", type: "listing_kit", photoCount: 2 })[1]!.kind).toBe(
      "front_back_composite"
    );
    expect(planCategoryShots({ category: "electronics", type: "listing_kit", photoCount: 1 })[1]!.kind).toBe(
      "studio_white"
    );
  });

  it("electronics Kit with 1 feature makes 1 panel and fills the rest with in-use shots", () => {
    const kinds = planCategoryShots({ category: "electronics", type: "listing_kit", photoCount: 1, featureCount: 1 }).map(
      (s) => s.kind
    );
    expect(kinds.filter((k) => k === "feature_panel")).toHaveLength(1);
    expect(kinds.filter((k) => k === "lifestyle")).toHaveLength(3);
  });
});

describe("categoryDetailsSchema", () => {
  it("requires at least one electronics feature after trimming blanks", () => {
    expect(categoryDetailsSchema.safeParse({ category: "electronics", electronics: { features: ["  ", ""] } }).success).toBe(
      false
    );
    const ok = categoryDetailsSchema.parse({ category: "electronics", electronics: { features: [" 128GB  storage ", ""] } });
    expect(ok).toEqual({ category: "electronics", electronics: { features: ["128GB storage"] } });
  });

  it("rejects too many or too long features", () => {
    const seven = Array.from({ length: 7 }, (_, i) => `f${i}`);
    expect(categoryDetailsSchema.safeParse({ category: "electronics", electronics: { features: seven } }).success).toBe(false);
    expect(
      categoryDetailsSchema.safeParse({ category: "electronics", electronics: { features: ["x".repeat(61)] } }).success
    ).toBe(false);
  });

  it("rejects unknown clothing values", () => {
    expect(
      categoryDetailsSchema.safeParse({
        category: "clothing",
        clothing: { modelGender: "robot", ageGroup: "adult", modelSize: "regular", fit: "regular" },
      }).success
    ).toBe(false);
  });
});

describe("readCategoryDetails", () => {
  it("treats old listings (no category) and invalid data as general", () => {
    expect(readCategoryDetails(undefined, undefined)).toEqual({ category: "general" });
    expect(readCategoryDetails("electronics", { electronics: { features: [] } })).toEqual({ category: "general" });
  });

  it("reads a stored category back", () => {
    const stored = { category: "jewellery", jewellery: { piece: "earrings" } };
    expect(readCategoryDetails("jewellery", stored)).toEqual(stored);
  });
});

describe("helpers", () => {
  it("a clothing Kit needs 2 photos; everything else 1", () => {
    expect(minPhotosFor("clothing", "listing_kit")).toBe(2);
    expect(minPhotosFor("clothing", "listing_product")).toBe(1);
    expect(minPhotosFor("electronics", "listing_kit")).toBe(1);
  });

  it("splits features in order across panels", () => {
    expect(splitFeatures(["a", "b", "c", "d", "e", "f"], 3)).toEqual([["a", "b"], ["c", "d"], ["e", "f"]]);
    expect(splitFeatures(["a", "b", "c", "d"], 3)).toEqual([["a", "b"], ["c"], ["d"]]);
    expect(splitFeatures(["a"], 3)).toEqual([["a"]]);
  });
});
