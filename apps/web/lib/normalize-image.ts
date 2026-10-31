/**
 * Turn whatever photo the seller picked into something every browser can preview and our
 * server can read, BEFORE compression + upload.
 *
 * - JPEG / PNG / WebP: passed through untouched (compressImage handles them).
 * - HEIC / HEIF (iPhone): decoded with a WASM libheif build (`heic-to`), loaded lazily
 *   only when a HEIC is actually picked (it's ~1-2 MB), then saved as JPEG.
 * - Anything else the browser can decode (AVIF, BMP, GIF, TIFF on Safari...): drawn onto
 *   a canvas and saved as JPEG (q0.9, longest edge <= 2000px).
 *
 * If conversion fails we return the original file; the server has its own HEIC fallback.
 */

export type ImageKind = "jpeg" | "png" | "webp" | "heic" | "other";

const MAX_EDGE = 2000;
const JPEG_QUALITY = 0.9;

// ISO-BMFF brands used by HEVC-coded HEIF files (iPhone photos), at byte offset 8 after "ftyp".
const HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"];

/** True when the first bytes look like an HEIC/HEIF container ("ftyp" + an HEVC brand at offset 4). */
export function isHeicMagic(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (ascii(4, 8) !== "ftyp") return false;
  return HEIC_BRANDS.includes(ascii(8, 12).toLowerCase());
}

/** Classify by MIME type, then file extension. Returns null when neither is conclusive. */
export function detectKindFromNameAndType(name: string, mimeType: string): ImageKind | null {
  const type = (mimeType || "").toLowerCase();
  if (type === "image/heic" || type === "image/heif" || type === "image/heic-sequence" || type === "image/heif-sequence")
    return "heic";
  if (type === "image/jpeg" || type === "image/jpg" || type === "image/pjpeg") return "jpeg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";

  const ext = (name.split(".").pop() || "").toLowerCase();
  if (ext === "heic" || ext === "heif") return "heic";
  if (!type) {
    if (ext === "jpg" || ext === "jpeg" || ext === "jfif") return "jpeg";
    if (ext === "png") return "png";
    if (ext === "webp") return "webp";
  }
  if (type.startsWith("image/")) return "other";
  return null;
}

/** Full detection: MIME/extension first, magic bytes as the tie-breaker (some Android galleries send no MIME). */
export function detectImageKind(name: string, mimeType: string, head?: Uint8Array): ImageKind {
  if (head && isHeicMagic(head)) return "heic";
  return detectKindFromNameAndType(name, mimeType) ?? "other";
}

/** File names we can accept even when the browser reports no MIME type. */
export const ACCEPTED_IMAGE_EXTENSIONS = /\.(jpe?g|jfif|png|webp|heic|heif|avif|gif|bmp|tiff?)$/i;

export function looksLikeImage(file: { name: string; type: string }): boolean {
  return (file.type || "").toLowerCase().startsWith("image/") || ACCEPTED_IMAGE_EXTENSIONS.test(file.name);
}

/** "IMG_1234.HEIC" -> "IMG_1234.jpg" */
export function toJpegName(name: string): string {
  const base = name.replace(/\.[^./\\]+$/, "") || "photo";
  return `${base}.jpg`;
}

async function readHead(file: Blob): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.slice(0, 16).arrayBuffer());
  } catch {
    return new Uint8Array();
  }
}

async function heicToJpeg(file: File): Promise<File> {
  const { heicTo } = await import("heic-to");
  const jpeg = await heicTo({ blob: file, type: "image/jpeg", quality: JPEG_QUALITY });
  // Downscale too: iPhone HEICs are 12-48 MP. Re-encoding via canvas keeps it consistent.
  const bitmapFile = new File([jpeg], toJpegName(file.name), { type: "image/jpeg" });
  return (await canvasToJpeg(bitmapFile).catch(() => null)) ?? bitmapFile;
}

async function canvasToJpeg(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    // White under transparent pixels (GIF/PNG-like sources) so JPEG doesn't turn them black.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
    if (!blob) throw new Error("canvas export failed");
    return new File([blob], toJpegName(file.name), { type: "image/jpeg" });
  } finally {
    bitmap.close?.();
  }
}

export async function normalizeImage(file: File): Promise<File> {
  const kind = detectImageKind(file.name, file.type, await readHead(file));
  if (kind === "jpeg" || kind === "png" || kind === "webp") return file;
  try {
    if (kind === "heic") {
      // Safari 17+ can decode HEIC natively; try the cheap path first, then the WASM decoder.
      try {
        return await canvasToJpeg(file);
      } catch {
        return await heicToJpeg(file);
      }
    }
    return await canvasToJpeg(file);
  } catch {
    return file; // server-side fallback will try
  }
}
