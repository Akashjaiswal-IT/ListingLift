import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { CATEGORY_EXAMPLES } from "./examples";

const PUBLIC = path.resolve(__dirname, "../../public");

describe("landing category examples", () => {
  it("every category has at least one original and one result", () => {
    expect(CATEGORY_EXAMPLES.length).toBeGreaterThan(0);
    for (const ex of CATEGORY_EXAMPLES) {
      expect(ex.originals.length, ex.id).toBeGreaterThan(0);
      expect(ex.results.length, ex.id).toBeGreaterThan(0);
    }
  });

  it("every image it points at exists in /public (no broken images on the landing page)", () => {
    for (const ex of CATEGORY_EXAMPLES) {
      const srcs = [...ex.originals, ...ex.results].map((s) => s.src).concat(ex.compare.before, ex.compare.after);
      for (const src of srcs) expect(existsSync(path.join(PUBLIC, src)), src).toBe(true);
    }
  });

  it("the before/after pair uses one of the category's own originals and results", () => {
    for (const ex of CATEGORY_EXAMPLES) {
      expect(ex.originals.map((s) => s.src)).toContain(ex.compare.before);
      expect(ex.results.map((s) => s.src)).toContain(ex.compare.after);
    }
  });

  it("has English and Hindi text everywhere", () => {
    for (const ex of CATEGORY_EXAMPLES) {
      for (const copy of [ex.chip, ex.product, ...[...ex.originals, ...ex.results].flatMap((s) => [s.label, s.alt])]) {
        expect(copy.en.trim(), ex.id).not.toBe("");
        expect(copy.hi.trim(), ex.id).not.toBe("");
      }
    }
  });

  it("shows the full sweatshirt kit (2 originals + 6 results) and the jhumkas", () => {
    const clothing = CATEGORY_EXAMPLES.find((e) => e.id === "clothing")!;
    expect(clothing.originals).toHaveLength(2);
    expect(clothing.results).toHaveLength(6);
    expect(CATEGORY_EXAMPLES.find((e) => e.id === "jewellery")?.results).toHaveLength(2);
  });

  it("lists no category without a real example (electronics stays hidden)", () => {
    expect(CATEGORY_EXAMPLES.map((e) => e.id)).not.toContain("electronics" as never);
  });
});
