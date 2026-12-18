import { describe, it, expect } from "vitest";
import { analyzePixels, evaluatePhoto, exportLayout, needsFix, SHARPNESS_MIN, type Pixels } from "./photo-check";
import { MARKETPLACE_IMAGE_RULES, MARKETPLACES, ruleForSlug } from "./marketplace-image-rules";

/** A w x h image filled by `paint(x, y)` -> [r, g, b]. */
function image(w: number, h: number, paint: (x: number, y: number) => [number, number, number]): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = paint(x, y);
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  return { width: w, height: h, data };
}

// Product = a checkered (detailed, sharp) block on white, filling `fill` of the frame.
const studioShot = (size: number, fill: number) => {
  const m = (size * (1 - fill)) / 2;
  return image(size, size, (x, y) =>
    x >= m && x < size - m && y >= m && y < size - m ? ((x >> 2) + (y >> 2)) % 2 ? [40, 40, 40] : [180, 120, 60] : [255, 255, 255]
  );
};
// "Bedsheet": a busy pattern edge to edge.
const bedsheet = (size: number) => image(size, size, (x, y) => ((x >> 3) ^ (y >> 3)) & 1 ? [150, 90, 120] : [210, 190, 150]);
// Smooth gradient = no detail at all (stands in for a blurry photo).
const blurry = (size: number) => image(size, size, (x, y) => [100 + (x * 50) / size, 120, 140 + (y * 40) / size]);

const facts = (over: Partial<Parameters<typeof evaluatePhoto>[0]> = {}) => ({
  width: 2000,
  height: 2000,
  fileBytes: 900 * 1024,
  mimeType: "image/jpeg",
  fileName: "photo.jpg",
  ...over,
});
const byId = (results: ReturnType<typeof evaluatePhoto>, id: string) => results.find((r) => r.id === id)!;

describe("marketplace image rules", () => {
  it("every marketplace has all fields and a unique checker page", () => {
    for (const r of MARKETPLACES) {
      expect(r.minLongestEdge).toBeGreaterThanOrEqual(500);
      expect(r.exportSide).toBeGreaterThanOrEqual(r.minLongestEdge);
      expect(r.minFill).toBeGreaterThan(0.5);
      expect(r.slug).toMatch(/^[a-z]+-image-checker$/);
      expect(ruleForSlug(r.slug)).toBe(r);
    }
    expect(new Set(MARKETPLACES.map((r) => r.slug)).size).toBe(3);
    expect(ruleForSlug("ebay-image-checker")).toBeUndefined();
  });
});

describe("analyzePixels", () => {
  it("sees a white background, measures the product box and calls a detailed product sharp", () => {
    const a = analyzePixels(studioShot(400, 0.86));
    expect(a.borderWhiteShare).toBeGreaterThan(0.99);
    expect(a.productBox).not.toBeNull();
    const fill = Math.max(a.productBox!.right - a.productBox!.left, a.productBox!.bottom - a.productBox!.top);
    expect(fill).toBeGreaterThan(0.84);
    expect(fill).toBeLessThan(0.88);
    expect(a.sharpness).toBeGreaterThan(SHARPNESS_MIN);
  });

  it("a busy bedsheet background is not white and has no measurable product box", () => {
    const a = analyzePixels(bedsheet(300));
    expect(a.borderWhiteShare).toBeLessThan(0.1);
    expect(a.productBox).toBeNull();
  });

  it("a detail-free (blurry) photo scores below the sharpness threshold", () => {
    expect(analyzePixels(blurry(300)).sharpness).toBeLessThan(SHARPNESS_MIN);
  });

  it("ignores a few stray specks on the white background", () => {
    const img = studioShot(400, 0.6);
    img.data.set([0, 0, 0], (5 * 400 + 5) * 4); // one dark pixel near the corner
    const a = analyzePixels(img);
    expect(a.productBox!.left).toBeGreaterThan(0.15);
  });
});

describe("evaluatePhoto", () => {
  it("a compliant 2000px white studio shot passes everything on Amazon", () => {
    const results = evaluatePhoto(facts(), analyzePixels(studioShot(400, 0.86)), MARKETPLACE_IMAGE_RULES.amazon);
    expect(results.every((r) => r.status === "pass")).toBe(true);
    expect(needsFix(results)).toBe(false);
  });

  it("a phone photo on a bedsheet fails the background (and fill can't be measured)", () => {
    const results = evaluatePhoto(facts(), analyzePixels(bedsheet(300)), MARKETPLACE_IMAGE_RULES.amazon);
    expect(byId(results, "background").status).toBe("fail");
    expect(byId(results, "fill").status).toBe("unknown");
    expect(needsFix(results)).toBe(true);
  });

  it("flags a photo that's too small to zoom", () => {
    const results = evaluatePhoto(facts({ width: 800, height: 800 }), analyzePixels(studioShot(400, 0.86)), MARKETPLACE_IMAGE_RULES.flipkart);
    expect(byId(results, "size").status).toBe("fail");
  });

  it("flags a product that's too small in the frame", () => {
    const results = evaluatePhoto(facts(), analyzePixels(studioShot(400, 0.5)), MARKETPLACE_IMAGE_RULES.amazon);
    expect(byId(results, "fill").status).toBe("fail");
  });

  it("Meesho requires square; Amazon only warns about very wide photos", () => {
    const a = analyzePixels(studioShot(400, 0.86));
    expect(byId(evaluatePhoto(facts({ width: 1200, height: 1000 }), a, MARKETPLACE_IMAGE_RULES.meesho), "aspect").status).toBe("fail");
    expect(byId(evaluatePhoto(facts({ width: 1200, height: 1000 }), a, MARKETPLACE_IMAGE_RULES.amazon), "aspect").status).toBe("pass");
    expect(byId(evaluatePhoto(facts({ width: 3000, height: 1000 }), a, MARKETPLACE_IMAGE_RULES.amazon), "aspect").status).toBe("fail");
  });

  it("checks file size only where a limit is published, and JPEG-only only for Flipkart", () => {
    const a = analyzePixels(studioShot(400, 0.86));
    expect(byId(evaluatePhoto(facts({ fileBytes: 11 * 1024 * 1024 }), a, MARKETPLACE_IMAGE_RULES.amazon), "fileSize").status).toBe("fail");
    expect(evaluatePhoto(facts(), a, MARKETPLACE_IMAGE_RULES.meesho).find((r) => r.id === "fileSize")).toBeUndefined();
    expect(byId(evaluatePhoto(facts({ mimeType: "image/png", fileName: "p.png" }), a, MARKETPLACE_IMAGE_RULES.flipkart), "format").status).toBe("fail");
    expect(evaluatePhoto(facts({ mimeType: "image/png" }), a, MARKETPLACE_IMAGE_RULES.amazon).find((r) => r.id === "format")).toBeUndefined();
  });

  it("a non-white background is only a recommendation on Meesho", () => {
    const bg = byId(evaluatePhoto(facts(), analyzePixels(bedsheet(300)), MARKETPLACE_IMAGE_RULES.meesho), "background");
    expect(bg.status).toBe("fail");
    expect(bg.required).toBe(false);
  });

  it("offers a fix for failed requirements, but not for a blurry photo alone", () => {
    const blurOnly = evaluatePhoto(facts(), { borderWhiteShare: 1, productBox: { left: 0.07, top: 0.07, right: 0.93, bottom: 0.93 }, sharpness: 1 }, MARKETPLACE_IMAGE_RULES.amazon);
    expect(byId(blurOnly, "sharpness").status).toBe("fail");
    expect(needsFix(blurOnly)).toBe(false);
  });

  it("every result has English and Hindi text", () => {
    for (const r of evaluatePhoto(facts(), analyzePixels(bedsheet(300)), MARKETPLACE_IMAGE_RULES.flipkart)) {
      expect(r.title.en && r.title.hi && r.detail.en && r.detail.hi).toBeTruthy();
    }
  });
});

describe("exportLayout (resize and pad, never crop)", () => {
  it.each(MARKETPLACES.map((r) => [r.name, r.exportSide] as const))("%s: output is the recommended square", (_, side) => {
    const l = exportLayout(3000, 2000, side);
    expect(l.side).toBe(side);
    expect(l.drawWidth).toBe(side);
    expect(l.drawHeight).toBeLessThanOrEqual(side);
    expect(l.dy).toBe(Math.floor((side - l.drawHeight) / 2));
  });

  it("keeps the whole photo visible for tall and small photos", () => {
    const tall = exportLayout(537, 1200, 1080);
    expect(tall.drawHeight).toBe(1080);
    expect(tall.drawWidth).toBeLessThan(1080);
    expect(tall.dx + tall.drawWidth).toBeLessThanOrEqual(1080);
    expect(Math.abs(tall.drawWidth / tall.drawHeight - 537 / 1200)).toBeLessThan(0.01);
  });
});
