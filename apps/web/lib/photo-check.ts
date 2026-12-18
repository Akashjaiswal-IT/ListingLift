import type { MarketplaceImageRule } from "./marketplace-image-rules";

/**
 * Free photo checker: pure pixel maths, no AI and no upload. The page decodes the photo in the
 * browser (decodeForCheck in photo-check-browser.ts) and passes the pixels here, so these functions
 * are plain and testable.
 *
 * All checks are heuristics, so results are worded "looks like" / "may", never as a guarantee.
 */

export interface Pixels {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row by row (ImageData layout). */
  data: Uint8ClampedArray | Uint8Array;
}

export interface PixelAnalysis {
  /** Share (0..1) of the outer frame band that is near-white. */
  borderWhiteShare: number;
  /** Bounding box of the product (non-white area) as fractions of the frame; null when the
   *  background isn't white enough to separate the product from it. */
  productBox: { left: number; top: number; right: number; bottom: number } | null;
  /** Variance of the Laplacian over the product area - higher is sharper. */
  sharpness: number;
}

export type CheckStatus = "pass" | "fail" | "unknown";
export type CheckId = "background" | "size" | "fill" | "aspect" | "fileSize" | "format" | "sharpness";
type Copy = { en: string; hi: string };

export interface CheckResult {
  id: CheckId;
  status: CheckStatus;
  /** A marketplace requirement (true) or a recommendation (false). */
  required: boolean;
  title: Copy;
  detail: Copy;
}

// Near-white thresholds. JPEG compression and soft studio light mean "pure white" is rarely 255.
const WHITE_MIN = 240; // every channel at least this = background white
const PRODUCT_MAX = 230; // any channel below this = part of the product
const BACKGROUND_PASS = 0.97; // share of the outer band that must be white
// Laplacian variance below this (on the ~1000px analysis copy) looks soft. Calibrated on real
// phone photos and a blurred copy of each (see photo-check.test.ts).
export const SHARPNESS_MIN = 40;

const isWhite = (d: Pixels["data"], i: number) => d[i]! >= WHITE_MIN && d[i + 1]! >= WHITE_MIN && d[i + 2]! >= WHITE_MIN;
const isProduct = (d: Pixels["data"], i: number) => d[i]! < PRODUCT_MAX || d[i + 1]! < PRODUCT_MAX || d[i + 2]! < PRODUCT_MAX;

export function analyzePixels(px: Pixels): PixelAnalysis {
  const { width: w, height: h, data } = px;

  // 1. Background: the outer band (2% of the short side, at least 2px) should be white.
  const band = Math.max(2, Math.round(Math.min(w, h) * 0.02));
  let bandTotal = 0;
  let bandWhite = 0;
  for (let y = 0; y < h; y++) {
    const inYBand = y < band || y >= h - band;
    for (let x = 0; x < w; x++) {
      if (!inYBand && x >= band && x < w - band) continue;
      bandTotal++;
      if (isWhite(data, (y * w + x) * 4)) bandWhite++;
    }
  }
  const borderWhiteShare = bandTotal ? bandWhite / bandTotal : 0;

  // 2. Product box: rows/columns with a meaningful amount of non-white pixels (ignores specks).
  let productBox: PixelAnalysis["productBox"] = null;
  if (borderWhiteShare >= 0.9) {
    const rowCounts = new Uint32Array(h);
    const colCounts = new Uint32Array(w);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (isProduct(data, (y * w + x) * 4)) {
          rowCounts[y]!++;
          colCounts[x]!++;
        }
      }
    }
    const rowMin = Math.max(1, Math.round(w * 0.005));
    const colMin = Math.max(1, Math.round(h * 0.005));
    let top = -1;
    let bottom = -1;
    let left = -1;
    let right = -1;
    for (let y = 0; y < h; y++) if (rowCounts[y]! >= rowMin) (top = top < 0 ? y : top), (bottom = y);
    for (let x = 0; x < w; x++) if (colCounts[x]! >= colMin) (left = left < 0 ? x : left), (right = x);
    if (top >= 0 && left >= 0) {
      productBox = { left: left / w, top: top / h, right: (right + 1) / w, bottom: (bottom + 1) / h };
    }
  }

  // 3. Sharpness: variance of a 4-neighbour Laplacian on luminance, over the product area
  //    (or the whole frame when there's no box). Flat white backgrounds are excluded so a clean
  //    studio photo isn't called blurry.
  const x0 = productBox ? Math.floor(productBox.left * w) : 0;
  const x1 = productBox ? Math.ceil(productBox.right * w) : w;
  const y0 = productBox ? Math.floor(productBox.top * h) : 0;
  const y1 = productBox ? Math.ceil(productBox.bottom * h) : h;
  const lum = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
  };
  let n = 0;
  let sum = 0;
  let sumSq = 0;
  for (let y = Math.max(1, y0); y < Math.min(h - 1, y1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(w - 1, x1); x++) {
      const v = lum(x - 1, y) + lum(x + 1, y) + lum(x, y - 1) + lum(x, y + 1) - 4 * lum(x, y);
      n++;
      sum += v;
      sumSq += v * v;
    }
  }
  const sharpness = n ? sumSq / n - (sum / n) ** 2 : 0;

  return { borderWhiteShare, productBox, sharpness };
}

const MB = 1024 * 1024;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const fileSizeText = (bytes: number) => (bytes < MB ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / MB).toFixed(1)} MB`);

export interface PhotoFacts {
  /** Real dimensions of the uploaded photo (not the analysis copy). */
  width: number;
  height: number;
  fileBytes: number;
  mimeType: string;
  fileName: string;
}

/** Turns the measurements into the marketplace checklist (most important first). */
export function evaluatePhoto(facts: PhotoFacts, analysis: PixelAnalysis, rule: MarketplaceImageRule): CheckResult[] {
  const results: CheckResult[] = [];
  const name = rule.name;

  // Background
  const whiteBg = analysis.borderWhiteShare >= BACKGROUND_PASS;
  results.push({
    id: "background",
    status: whiteBg ? "pass" : "fail",
    required: rule.whiteBackgroundRequired,
    title: { en: "White background", hi: "सफ़ेद बैकग्राउंड" },
    detail: whiteBg
      ? { en: "The background looks pure white.", hi: "बैकग्राउंड पूरी तरह सफ़ेद लग रहा है।" }
      : rule.whiteBackgroundRequired
      ? {
          en: `The background isn't plain white. ${name} needs a pure white background for the main photo.`,
          hi: `बैकग्राउंड सादा सफ़ेद नहीं है। ${name} पर मुख्य फ़ोटो का बैकग्राउंड पूरी तरह सफ़ेद होना चाहिए।`,
        }
      : {
          en: `The background isn't plain white. A clean white or light background looks best on ${name}.`,
          hi: `बैकग्राउंड सादा सफ़ेद नहीं है। ${name} पर साफ़ सफ़ेद या हल्का बैकग्राउंड सबसे अच्छा दिखता है।`,
        },
  });

  // Size
  const longest = Math.max(facts.width, facts.height);
  const bigEnough = longest >= rule.minLongestEdge;
  results.push({
    id: "size",
    status: bigEnough ? "pass" : "fail",
    required: true,
    title: { en: "Photo size", hi: "फ़ोटो का साइज़" },
    detail: {
      en: `${facts.width} × ${facts.height}px. ${name} needs at least ${rule.minLongestEdge}px on the longest side${bigEnough ? "." : " so buyers can zoom."}`,
      hi: `${facts.width} × ${facts.height}px। ${name} पर सबसे लंबी तरफ़ कम से कम ${rule.minLongestEdge}px चाहिए${bigEnough ? "।" : " ताकि खरीदार ज़ूम कर सकें।"}`,
    },
  });

  // Fill (only measurable on a white background)
  if (!analysis.productBox) {
    results.push({
      id: "fill",
      status: "unknown",
      required: rule.whiteBackgroundRequired,
      title: { en: "Product fills the frame", hi: "प्रोडक्ट फ़्रेम भरता है" },
      detail: {
        en: "Can't measure on a busy background. On white, the product should fill about " + pct(rule.minFill) + " of the photo.",
        hi: "भरे हुए बैकग्राउंड पर नाप नहीं सकते। सफ़ेद पर प्रोडक्ट फ़ोटो का लगभग " + pct(rule.minFill) + " भरना चाहिए।",
      },
    });
  } else {
    const b = analysis.productBox;
    const fill = Math.max(b.right - b.left, b.bottom - b.top);
    const ok = fill >= rule.minFill - 0.02;
    results.push({
      id: "fill",
      status: ok ? "pass" : "fail",
      required: rule.whiteBackgroundRequired,
      title: { en: "Product fills the frame", hi: "प्रोडक्ट फ़्रेम भरता है" },
      detail: {
        en: `The product fills about ${pct(fill)} of the photo; ${name} expects about ${pct(rule.minFill)}.`,
        hi: `प्रोडक्ट फ़ोटो का लगभग ${pct(fill)} भरता है; ${name} लगभग ${pct(rule.minFill)} चाहता है।`,
      },
    });
  }

  // Aspect ratio
  const ratio = facts.width / facts.height;
  const square = Math.abs(ratio - 1) <= 0.02;
  const nearSquare = ratio >= 0.8 && ratio <= 1.25;
  const aspectOk = rule.squareRequired ? square : nearSquare;
  results.push({
    id: "aspect",
    status: aspectOk ? "pass" : "fail",
    required: rule.squareRequired,
    title: { en: "Shape", hi: "आकार" },
    detail: aspectOk
      ? { en: "Good shape for a product tile.", hi: "प्रोडक्ट टाइल के लिए सही आकार।" }
      : rule.squareRequired
      ? { en: `${name} photos should be square (1:1).`, hi: `${name} की फ़ोटो चौकोर (1:1) होनी चाहिए।` }
      : {
          en: `Very wide or tall photos show with big empty borders on ${name}. Square works best.`,
          hi: `बहुत चौड़ी या लंबी फ़ोटो ${name} पर खाली किनारों के साथ दिखती हैं। चौकोर सबसे अच्छी रहती है।`,
        },
  });

  // File size (only where the marketplace publishes a limit)
  if (rule.maxFileBytes !== null) {
    const ok = facts.fileBytes <= rule.maxFileBytes;
    results.push({
      id: "fileSize",
      status: ok ? "pass" : "fail",
      required: true,
      title: { en: "File size", hi: "फ़ाइल साइज़" },
      detail: {
        en: `${fileSizeText(facts.fileBytes)}; ${name} accepts up to ${Math.round(rule.maxFileBytes / MB)} MB.`,
        hi: `${fileSizeText(facts.fileBytes)}; ${name} पर ${Math.round(rule.maxFileBytes / MB)} MB तक चलता है।`,
      },
    });
  }

  // Format
  if (rule.jpegOnly) {
    const isJpeg = /^image\/jpe?g$/i.test(facts.mimeType) || /\.jpe?g$/i.test(facts.fileName);
    results.push({
      id: "format",
      status: isJpeg ? "pass" : "fail",
      required: true,
      title: { en: "File type", hi: "फ़ाइल टाइप" },
      detail: isJpeg
        ? { en: "JPEG - accepted.", hi: "JPEG - मान्य।" }
        : { en: `${name} accepts JPEG only. The resized download below is a JPEG.`, hi: `${name} पर सिर्फ़ JPEG चलता है। नीचे का डाउनलोड JPEG है।` },
    });
  }

  // Sharpness
  const sharp = analysis.sharpness >= SHARPNESS_MIN;
  results.push({
    id: "sharpness",
    status: sharp ? "pass" : "fail",
    required: false,
    title: { en: "Sharpness", hi: "शार्पनेस" },
    detail: sharp
      ? { en: "Looks sharp.", hi: "साफ़ और शार्प लग रही है।" }
      : { en: "The photo may be blurry or out of focus.", hi: "फ़ोटो धुंधली या आउट ऑफ़ फ़ोकस हो सकती है।" },
  });

  return results;
}

/**
 * True when a REQUIRED check failed or couldn't be confirmed - the cases a Peshkar studio photo
 * fixes (white background, fill, size, shape, format). Blur alone doesn't trigger it: a new photo
 * can't add detail the original never had.
 */
export function needsFix(results: CheckResult[]): boolean {
  return results.some((r) => r.status !== "pass" && r.required);
}

/**
 * Where to draw the photo on a white square of `side` px so the WHOLE photo stays visible
 * (scaled to fit, centred, never cropped).
 */
export function exportLayout(width: number, height: number, side: number) {
  const scale = side / Math.max(width, height);
  const drawWidth = Math.round(width * scale);
  const drawHeight = Math.round(height * scale);
  return { side, drawWidth, drawHeight, dx: Math.floor((side - drawWidth) / 2), dy: Math.floor((side - drawHeight) / 2) };
}
