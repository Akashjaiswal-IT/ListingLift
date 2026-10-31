import { describe, it, expect } from "vitest";
import { friendlyGenerationError, isNeverStarted } from "./generation-status";

describe("isNeverStarted", () => {
  it("ignores 'uploaded' while the start request is still in flight", () => {
    expect(isNeverStarted("uploaded", true)).toBe(false);
  });

  it("treats 'uploaded' as never started once no start request is pending", () => {
    expect(isNeverStarted("uploaded", false)).toBe(true);
  });

  it("never flags a claimed or finished listing", () => {
    for (const status of ["queued", "processing", "completed", "failed", undefined]) {
      expect(isNeverStarted(status, false)).toBe(false);
    }
  });
});

describe("friendlyGenerationError", () => {
  it("has a specific sentence per known code in both languages", () => {
    expect(friendlyGenerationError("busy", false)).toMatch(/very busy/);
    expect(friendlyGenerationError("photo_unreadable", false)).toMatch(/JPG or PNG/);
    expect(friendlyGenerationError("no_product_found", false)).toMatch(/couldn't find the product/);
    for (const code of ["busy", "photo_unreadable", "no_product_found", "generation_failed"]) {
      expect(friendlyGenerationError(code, true)).not.toBe(friendlyGenerationError(code, false));
    }
  });

  it("falls back to the generic sentence for unknown or missing codes", () => {
    const generic = "Something went wrong while creating your images.";
    expect(friendlyGenerationError("generation_failed", false)).toBe(generic);
    expect(friendlyGenerationError(null, false)).toBe(generic);
    expect(friendlyGenerationError(undefined, false)).toBe(generic);
    expect(friendlyGenerationError("Gemini 429 raw text", false)).toBe(generic);
  });
});
