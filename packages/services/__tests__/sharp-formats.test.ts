import { describe, it, expect } from "vitest";
import sharp from "sharp";
import {
  isHeicBuffer,
  optimizeForAi,
  generateThumbnail,
  getImageMetadata,
  validateImageBuffer,
} from "../image/sharp.service";

function ftyp(brand: string, extra = 32): Buffer {
  const b = Buffer.alloc(12 + extra);
  b.writeUInt32BE(24, 0);
  b.write("ftyp", 4, "ascii");
  b.write(brand, 8, "ascii");
  return b;
}

describe("isHeicBuffer", () => {
  it("detects HEVC HEIF brands", () => {
    for (const brand of ["heic", "heix", "mif1", "hevc"]) expect(isHeicBuffer(ftyp(brand))).toBe(true);
  });
  it("does not treat AVIF or JPEG as HEIC", () => {
    expect(isHeicBuffer(ftyp("avif"))).toBe(false);
    expect(isHeicBuffer(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
    expect(isHeicBuffer(Buffer.alloc(3))).toBe(false);
  });
});

describe("sharp service with odd inputs", () => {
  it("still throws cleanly on a non-image buffer", async () => {
    const junk = Buffer.from("this is definitely not an image, just some text bytes");
    await expect(optimizeForAi(junk)).rejects.toThrow();
    await expect(generateThumbnail(junk)).rejects.toThrow();
    await expect(getImageMetadata(junk)).rejects.toThrow();
    const v = await validateImageBuffer(junk);
    expect(v.isValid).toBe(false);
  });

  it("throws (not hangs) on a truncated HEIC header", async () => {
    await expect(optimizeForAi(ftyp("heic"))).rejects.toThrow();
  });

  it("reads GIF and TIFF and outputs JPEG for the AI", async () => {
    const base = sharp({ create: { width: 200, height: 150, channels: 3, background: { r: 200, g: 30, b: 30 } } });
    for (const input of [await base.clone().gif().toBuffer(), await base.clone().tiff().toBuffer()]) {
      const out = await optimizeForAi(input);
      const meta = await sharp(out).metadata();
      expect(meta.format).toBe("jpeg");
      expect(meta.width).toBe(200);
    }
  });

  it("validateImageBuffer lists the accepted formats in its message", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200"/></svg>');
    const v = await validateImageBuffer(svg);
    expect(v.isValid).toBe(false);
    expect(v.error).toContain("HEIC");
  });
});
