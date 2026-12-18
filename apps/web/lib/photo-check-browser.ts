import { normalizeImage } from "./normalize-image";
import { exportLayout, type Pixels } from "./photo-check";

/** Longest side of the copy the checks run on: enough detail for sharpness, fast on phones. */
const ANALYSIS_EDGE = 1000;

export interface DecodedPhoto {
  /** The photo as the seller picked it, converted (HEIC -> JPEG) when needed. */
  file: File;
  /** Real size of the photo. */
  width: number;
  height: number;
  /** Downscaled RGBA copy for the checks. */
  pixels: Pixels;
}

async function toBitmap(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

/** Decodes the photo IN THE BROWSER (nothing is uploaded) and returns a small copy for the checks. */
export async function decodeForCheck(original: File): Promise<DecodedPhoto> {
  const file = await normalizeImage(original);
  const bitmap = await toBitmap(file);
  try {
    const scale = Math.min(1, ANALYSIS_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("canvas unavailable");
    ctx.drawImage(bitmap, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    return { file, width: bitmap.width, height: bitmap.height, pixels: { width: w, height: h, data } };
  } finally {
    bitmap.close?.();
  }
}

/**
 * The free download: the WHOLE photo scaled onto a white square of `side` px (padded, never
 * cropped), saved as a high-quality JPEG - the format every marketplace accepts.
 */
export async function renderResizedJpeg(file: File, side: number): Promise<Blob> {
  const bitmap = await toBitmap(file);
  try {
    const { dx, dy, drawWidth, drawHeight } = exportLayout(bitmap.width, bitmap.height, side);
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, side, side);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, dx, dy, drawWidth, drawHeight);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("could not create the JPEG");
    return blob;
  } finally {
    bitmap.close?.();
  }
}
