import { describe, it, expect } from "vitest";
import {
  isHeicMagic,
  detectKindFromNameAndType,
  detectImageKind,
  looksLikeImage,
  toJpegName,
  normalizeImage,
} from "./normalize-image";

function ftyp(brand: string): Uint8Array {
  const bytes = new Uint8Array(16);
  bytes.set([0, 0, 0, 0x18], 0);
  bytes.set(Array.from("ftyp").map((c) => c.charCodeAt(0)), 4);
  bytes.set(Array.from(brand).map((c) => c.charCodeAt(0)), 8);
  return bytes;
}

describe("isHeicMagic", () => {
  it.each(["heic", "heix", "mif1", "hevc", "msf1"])("detects ftyp%s", (brand) => {
    expect(isHeicMagic(ftyp(brand))).toBe(true);
  });
  it("rejects AVIF, MP4 and JPEG headers", () => {
    expect(isHeicMagic(ftyp("avif"))).toBe(false);
    expect(isHeicMagic(ftyp("isom"))).toBe(false);
    expect(isHeicMagic(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
  });
  it("rejects short buffers", () => {
    expect(isHeicMagic(new Uint8Array(4))).toBe(false);
  });
});

describe("detectKindFromNameAndType", () => {
  it("uses MIME first", () => {
    expect(detectKindFromNameAndType("a.bin", "image/heic")).toBe("heic");
    expect(detectKindFromNameAndType("a.bin", "image/heif")).toBe("heic");
    expect(detectKindFromNameAndType("a.jpg", "image/jpeg")).toBe("jpeg");
    expect(detectKindFromNameAndType("a", "image/png")).toBe("png");
    expect(detectKindFromNameAndType("a", "image/webp")).toBe("webp");
    expect(detectKindFromNameAndType("a.avif", "image/avif")).toBe("other");
    expect(detectKindFromNameAndType("a.bmp", "image/bmp")).toBe("other");
  });
  it("falls back to the extension (case-insensitive)", () => {
    expect(detectKindFromNameAndType("IMG_1.HEIC", "")).toBe("heic");
    expect(detectKindFromNameAndType("IMG_1.heif", "application/octet-stream")).toBe("heic");
    expect(detectKindFromNameAndType("x.JPG", "")).toBe("jpeg");
    expect(detectKindFromNameAndType("x.png", "")).toBe("png");
  });
  it("returns null for unknown non-images", () => {
    expect(detectKindFromNameAndType("notes.txt", "text/plain")).toBeNull();
    expect(detectKindFromNameAndType("blob", "")).toBeNull();
  });
});

describe("detectImageKind", () => {
  it("magic bytes win over a misleading name/type", () => {
    expect(detectImageKind("photo.jpg", "image/jpeg", ftyp("heic"))).toBe("heic");
  });
  it("defaults to other", () => {
    expect(detectImageKind("blob", "")).toBe("other");
  });
});

describe("helpers", () => {
  it("looksLikeImage accepts image MIME or known extensions", () => {
    expect(looksLikeImage({ name: "a.heic", type: "" })).toBe(true);
    expect(looksLikeImage({ name: "a.tif", type: "" })).toBe(true);
    expect(looksLikeImage({ name: "a", type: "image/avif" })).toBe(true);
    expect(looksLikeImage({ name: "a.pdf", type: "application/pdf" })).toBe(false);
  });
  it("toJpegName swaps the extension", () => {
    expect(toJpegName("IMG_1234.HEIC")).toBe("IMG_1234.jpg");
    expect(toJpegName("noext")).toBe("noext.jpg");
  });
});

describe("normalizeImage", () => {
  it("passes JPEG/PNG/WebP through untouched", async () => {
    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff])], "a.jpg", { type: "image/jpeg" });
    expect(await normalizeImage(jpeg)).toBe(jpeg);
    const png = new File([new Uint8Array([0x89, 0x50])], "a.png", { type: "image/png" });
    expect(await normalizeImage(png)).toBe(png);
  });
  it("returns the original when conversion is impossible (no DOM here)", async () => {
    const bmp = new File([new Uint8Array([0x42, 0x4d, 0, 0])], "a.bmp", { type: "image/bmp" });
    expect(await normalizeImage(bmp)).toBe(bmp);
  });
});
