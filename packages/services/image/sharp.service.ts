import sharp from "sharp";
import heicConvert from "heic-convert";

export interface ImageMetadataResult {
  width: number;
  height: number;
  format: string;
  sizeBytes: number;
}

// ISO-BMFF brands used by HEVC-coded HEIF files (iPhone photos). AVIF ("avif"/"avis") is
// deliberately absent: sharp's prebuilt libvips decodes AV1-HEIF itself.
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

/** True when the buffer starts like an HEIC/HEIF file ("ftyp" at offset 4 + an HEVC brand). */
export function isHeicBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 12) return false;
  if (buffer.toString("ascii", 4, 8) !== "ftyp") return false;
  return HEIC_BRANDS.has(buffer.toString("ascii", 8, 12).toLowerCase());
}

/** Decode an HEVC-HEIC buffer to JPEG with the pure-JS/WASM decoder (sharp here can't read it). */
export async function heicToJpegBuffer(buffer: Buffer): Promise<Buffer> {
  const out = await heicConvert({ buffer: new Uint8Array(buffer), format: "JPEG", quality: 0.92 });
  return Buffer.from(out);
}

/**
 * Run a sharp operation; if sharp can't decode the input and it is an HEIC, convert it to
 * JPEG with heic-convert and retry once. Anything else rethrows the original sharp error.
 * (Clients normally convert HEIC before upload, this catches old cached clients and API use.)
 */
async function withHeicFallback<T>(buffer: Buffer, op: (input: Buffer) => Promise<T>): Promise<T> {
  try {
    return await op(buffer);
  } catch (err) {
    if (!isHeicBuffer(buffer)) throw err;
    let jpeg: Buffer;
    try {
      jpeg = await heicToJpegBuffer(buffer);
    } catch {
      throw err;
    }
    return await op(jpeg);
  }
}

/** Returns a buffer sharp can read: the input itself, or a JPEG decoded from an HEIC sharp can't read. */
export async function ensureSharpReadable(buffer: Buffer): Promise<Buffer> {
  return withHeicFallback(buffer, async (input) => {
    await sharp(input).metadata();
    // metadata() can succeed on a HEIF container it can't actually decode; force a tiny decode.
    await sharp(input).resize(8, 8, { fit: "inside" }).raw().toBuffer();
    return input;
  });
}

export async function getImageMetadata(buffer: Buffer): Promise<ImageMetadataResult> {
  const metadata = await withHeicFallback(buffer, (input) => sharp(input).metadata());
  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: isHeicBuffer(buffer) ? "heic" : metadata.format || "unknown",
    sizeBytes: buffer.length,
  };
}

export async function validateImageBuffer(buffer: Buffer): Promise<{
  isValid: boolean;
  error?: string;
  metadata?: ImageMetadataResult;
}> {
  try {
    const meta = await getImageMetadata(buffer);
    const allowedFormats = ["jpeg", "jpg", "png", "webp", "heic", "heif", "avif", "gif", "tiff"];
    if (!allowedFormats.includes(meta.format.toLowerCase())) {
      return {
        isValid: false,
        error: `Unsupported image format: ${meta.format}. Allowed: JPG, PNG, WEBP, HEIC, AVIF, GIF, TIFF.`,
      };
    }

    if (meta.width < 100 || meta.height < 100) {
      return {
        isValid: false,
        error: "Image dimensions too small. Minimum 100x100 pixels.",
      };
    }

    return { isValid: true, metadata: meta };
  } catch (err: any) {
    return { isValid: false, error: err.message || "Invalid image buffer" };
  }
}

export async function generateThumbnail(
  buffer: Buffer,
  maxWidth: number = 320,
  maxHeight: number = 320
): Promise<Buffer> {
  return withHeicFallback(buffer, (input) =>
    sharp(input)
      .resize(maxWidth, maxHeight, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer()
  );
}

export async function optimizeForAi(buffer: Buffer): Promise<Buffer> {
  return withHeicFallback(buffer, (input) =>
    sharp(input)
      .resize(1536, 1536, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer()
  );
}
