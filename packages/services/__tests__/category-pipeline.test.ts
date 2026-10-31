import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { buildCategorySceneText, buildOnBodyLock, panelLayout } from "../ai/category-prompts";
import { buildSceneText } from "../ai/gemini.service";
import { shotKindRules } from "../ai/fidelity-check.service";
import { categoryCopyFacts, planCategoryShots, type CategoryDetails } from "../category/category";
import { composeFrontBack } from "../image/front-back-composite";
import { renderFeaturePanel } from "../card/feature-panel.service";

const clothing: Exclude<CategoryDetails, { category: "general" }> = {
  category: "clothing",
  clothing: { modelGender: "male", ageGroup: "adult", modelSize: "regular", fit: "oversized" },
};
const kidClothing: Exclude<CategoryDetails, { category: "general" }> = {
  category: "clothing",
  clothing: { modelGender: "female", ageGroup: "kid", modelSize: "regular", fit: "regular" },
};
const jewellery: Exclude<CategoryDetails, { category: "general" }> = { category: "jewellery", jewellery: { piece: "earrings" } };
const electronics: Exclude<CategoryDetails, { category: "general" }> = {
  category: "electronics",
  electronics: { features: ["50MP camera", "128GB storage"] },
};

const FIXED_SURFACES = /\b(marble|stone|pedestal|travertine|plinth|podium)\b/i;

function allSceneTexts(details: Exclude<CategoryDetails, { category: "general" }>, photoCount: number): string[] {
  const shots = planCategoryShots({ category: details.category, type: "listing_kit", photoCount, featureCount: 3 });
  return shots.map((shot) => buildCategorySceneText({ shot, details, styling: null, scenePrompt: "SCENE" }));
}

describe("category scene prompts", () => {
  it("never hard-code a surface, pedestal or stone (scenes come from the product analysis)", () => {
    for (const details of [clothing, jewellery, electronics]) {
      for (const text of allSceneTexts(details, 2)) expect(text).not.toMatch(FIXED_SURFACES);
    }
    expect(buildSceneText("studio_premium", "SCENE")).not.toMatch(FIXED_SURFACES);
    expect(buildSceneText("lifestyle", "SCENE")).not.toMatch(FIXED_SURFACES);
  });

  it("the general styled shot uses the per-product brief, and lifestyle a different one", () => {
    expect(buildSceneText("studio_premium", "on a hotel-room floor")).toContain("Setting: on a hotel-room floor");
    expect(buildSceneText("lifestyle", "A", "on a gym bench")).toContain("Setting: on a gym bench");
    expect(buildSceneText("lifestyle", "A")).toContain("clearly different real place");
  });

  it("every category's first shot is the pure-white catalog photo", () => {
    for (const details of [clothing, jewellery, electronics]) {
      expect(allSceneTexts(details, 2)[0]).toContain("pure white (#FFFFFF)");
    }
  });

  it("clothing white shots show front then back on an invisible mannequin", () => {
    const [front, back] = allSceneTexts(clothing, 2);
    expect(front).toContain("FRONT facing the camera");
    expect(back).toContain("BACK facing the camera");
    expect(front).toContain("invisible (ghost) mannequin");
  });

  it("model shots use an attractive professional model in a real fashion pose; children get catalogue-only rules", () => {
    const shot = { kind: "model_front" as const, sourceIndex: 0, variant: 0 };
    const adult = buildCategorySceneText({ shot, details: clothing, styling: null, scenePrompt: "" });
    expect(adult).toContain("professional fashion model (man)");
    expect(adult).toContain("NOT stiff and NOT standing straight with arms at the sides");
    expect(adult).not.toMatch(/Indian/);
    expect(adult).toContain("oversized");
    expect(adult).not.toContain("children's clothing catalogue");
    const kid = buildCategorySceneText({ shot, details: kidClothing, styling: null, scenePrompt: "" });
    expect(kid).toContain("girl");
    expect(kid).toContain("children's clothing catalogue photo");
    expect(kid).toContain("no fashion-editorial or suggestive pose");
    // never beauty descriptors for children
    expect(kid).not.toMatch(/attractive|beautiful|top model/i);
  });

  it("styling from the analysis replaces the fallbacks", () => {
    const shot = { kind: "on_fabric" as const, sourceIndex: 0, variant: 1 };
    const text = buildCategorySceneText({
      shot,
      details: jewellery,
      styling: { fabricA: "blush satin", fabricB: "deep green velvet" },
      scenePrompt: "",
    });
    expect(text).toContain("deep green velvet");
  });

  it("worn jewellery stays at true size and on the right body part", () => {
    const text = buildCategorySceneText({
      shot: { kind: "worn_closeup", sourceIndex: 0, variant: 0 },
      details: jewellery,
      styling: null,
      scenePrompt: "",
    });
    expect(text).toContain("on the ears");
    expect(text).toContain("TRUE real-world size");
  });

  it("feature panels leave empty space on the side the overlay writes to, with no text", () => {
    for (const variant of [0, 1, 2]) {
      const text = buildCategorySceneText({
        shot: { kind: "feature_panel", sourceIndex: 0, variant },
        details: electronics,
        styling: null,
        scenePrompt: "",
      });
      const side = panelLayout(variant);
      expect(text).toContain(side === "top" ? "upper 40%" : `filling the ${side} half`);
      expect(text).toContain("Add no text");
    }
  });

  it("the on-body lock drops the 'standing upright' retail presentation and judges wear both ways", () => {
    expect(buildOnBodyLock(false)).not.toContain("standing upright");
    expect(buildOnBodyLock(true)).toContain("never add, enlarge or darken wear");
  });
});

describe("judge rules per shot kind", () => {
  it("worn shots compare only the product; styled shots check the scene", () => {
    expect(shotKindRules("model_front")).toContain("judge ONLY the product");
    expect(shotKindRules("fabric_closeup")).toContain("only part of the product is visible on purpose");
    expect(shotKindRules("studio_premium")).toContain('start such an issue with "scene:"');
    expect(shotKindRules("studio_white")).toBe("");
    expect(shotKindRules(undefined)).toBe("");
  });
});

describe("seller facts for the copy", () => {
  it("electronics features and clothing details are passed verbatim; nothing is invented", () => {
    expect(categoryCopyFacts(electronics)).toEqual(["50MP camera", "128GB storage"]);
    expect(categoryCopyFacts(clothing)).toContain("Fit: oversized");
    expect(categoryCopyFacts({ category: "general" })).toEqual([]);
  });
});

async function solidProduct(width: number, height: number): Promise<Buffer> {
  const product = await sharp({ create: { width, height, channels: 3, background: { r: 120, g: 40, b: 50 } } })
    .png()
    .toBuffer();
  return sharp({ create: { width: 1000, height: 1000, channels: 3, background: { r: 255, g: 255, b: 255 } } })
    .composite([{ input: product, gravity: "center" }])
    .jpeg()
    .toBuffer();
}

describe("code-only finishing steps", () => {
  it("composes front and back side by side on pure white", async () => {
    const out = await composeFrontBack(await solidProduct(300, 600), await solidProduct(300, 600));
    const meta = await sharp(out).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(meta.height);
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => data[(y * info.width + x) * info.channels]!;
    const mid = Math.round(info.height / 2);
    expect(px(5, 5)).toBeGreaterThan(245); // white corner
    expect(px(Math.round(info.width * 0.27), mid)).toBeLessThan(200); // front product, left half
    expect(px(Math.round(info.width * 0.73), mid)).toBeLessThan(200); // back product, right half
    expect(px(Math.round(info.width / 2), mid)).toBeGreaterThan(245); // white gap between them
  }, 30000);

  it("writes the seller's features on the empty side of the panel", async () => {
    const scene = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: { r: 235, g: 230, b: 225 } } })
      .jpeg()
      .toBuffer();
    const blank = await renderFeaturePanel(scene, [], 0);
    const panel = await renderFeaturePanel(scene, ["50MP Sony main camera with OIS", "128GB storage"], 0);
    // stats() reads the pipeline input, so materialise the crop first.
    const stats = async (buf: Buffer, left: number) => {
      const crop = await sharp(buf).extract({ left, top: 200, width: 700, height: 1600 }).png().toBuffer();
      return (await sharp(crop).stats()).channels[0]!.stdev;
    };
    // Text (dark ink) appears in the left half and nowhere on the right half.
    expect(await stats(panel, 150)).toBeGreaterThan((await stats(blank, 150)) + 5);
    expect(Math.abs((await stats(panel, 1200)) - (await stats(blank, 1200)))).toBeLessThan(2);
  }, 60000);
});
