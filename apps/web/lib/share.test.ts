import { describe, it, expect } from "vitest";
import { safeFileBaseName, shareFileBaseName } from "./share";
import { downloadErrorMessage } from "./download";

describe("safeFileBaseName", () => {
  it("slugifies Latin titles", () => {
    expect(safeFileBaseName("Cotton Kurti (Blue)")).toBe("cotton-kurti-blue");
  });
  it("falls back to peshkar when the title has no Latin letters", () => {
    expect(safeFileBaseName("लाल कुर्ती")).toBe("peshkar");
    expect(safeFileBaseName(undefined)).toBe("peshkar");
  });
});

describe("shareFileBaseName", () => {
  it("keeps a Latin title as-is", () => {
    expect(shareFileBaseName("Trolley Bag", { listingId: "abc" })).toBe("trolley-bag");
  });
  it("adds the last 6 chars of the listing id for a Hindi title", () => {
    expect(shareFileBaseName("लाल कुर्ती", { listingId: "6720f1a2b3c4d5e6f7a8b9c0" })).toBe("peshkar-a8b9c0");
  });
  it("uses a stable hash of the first image path (ignoring the presign query)", () => {
    const a = shareFileBaseName("लाल कुर्ती", { firstUrl: "https://x.r2.dev/u/1/img.webp?X-Amz-Signature=aaa" });
    const b = shareFileBaseName("लाल कुर्ती", { firstUrl: "https://x.r2.dev/u/1/img.webp?X-Amz-Signature=bbb" });
    const c = shareFileBaseName("लाल कुर्ती", { firstUrl: "https://x.r2.dev/u/2/img.webp" });
    expect(a).toMatch(/^peshkar-[a-z0-9]{6}$/);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
  it("falls back to a time-based suffix", () => {
    expect(shareFileBaseName(undefined, { now: 1_700_000_000_000 })).toMatch(/^peshkar-[a-z0-9]{6}$/);
  });
});

describe("downloadErrorMessage", () => {
  it("is bilingual", () => {
    for (const status of [401, 403, 404, 500]) {
      expect(downloadErrorMessage(status, false)).toMatch(/[A-Za-z]/);
      expect(downloadErrorMessage(status, true)).toMatch(/[\u0900-\u097F]/);
    }
  });
});
