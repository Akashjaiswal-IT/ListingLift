import OpenAI from "openai";
import { trackAIGeneration } from "./ai-observability";
import { aiOfflineFallbackAllowed } from "./offline-fallback";
import {
  sanitizeCategoryStyling,
  sanitizeInventory,
  sanitizeProductBox,
  sanitizeStyledScene,
  type ProductAnalysis,
  type ProductBox,
} from "./product-inventory";
import type { CategoryDetails } from "../category/category";

// gpt-4.1 read printed text and product boxes correctly on real seller photos where gpt-4o-mini did not, and
// gpt-4o-mini bills ~15x more tokens per image, so per call it costs about the same or less.
export const PRODUCT_ANALYSIS_MODEL = "gpt-4.1";
const ANALYSIS_TIMEOUT_MS = 20000;
const ANALYSIS_MAX_RETRIES = 2;
const MAX_PHOTOS = 5;
const MAX_SCENE_CHARS = 1200;

export interface PromptEnhancerParams {
  imageBuffers: Buffer[];
  userTitle?: string;
  userDescription?: string;
  userPrompt?: string;
  /** Category + seller details; omitted = general (today's behaviour). */
  categoryDetails?: CategoryDetails;
  /** Electronics: the seller's features split into panels (one scene brief is written per group). */
  featureGroups?: string[][];
  /** Something the seller says is NOT part of the product (e.g. a removable sticker); evals only today. */
  excludeFromProduct?: string;
}

// These words push Gemini toward a glossy computer-render look instead of a real photograph.
const BANNED_WORDS_RE =
  /\b(?:8k|4k|uhd|award[\s-]?winning|hyper[\s-]?realistic|photo[\s-]?realistic|pristine|masterpiece|ultra[\s-]?detailed|cinematic|rendered|render|cgi|3d)\b/gi;

/** Removes render-look buzzwords and tidies the punctuation they leave behind. */
export function stripBannedWords(text: string): string {
  return text
    .replace(BANNED_WORDS_RE, "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;:])(?:\s*[,;:])+/g, "$1")
    .replace(/[,;:]\s*\./g, ".")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,.;:]+/, "")
    .trim();
}

function oneLine(text: string | undefined): string {
  return (text || "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function fallbackScenePrompt(params: PromptEnhancerParams): string {
  const title = oneLine(params.userTitle) || "the product";
  const style = oneLine(params.userPrompt);
  const styleClause = style ? ` Styling direction: ${style}.` : "";
  return stripBannedWords(
    `Studio product photograph of ${title}, standing on a clean matte surface in front of a seamless neutral backdrop, nothing touching the product. Soft key light from camera-left through a large diffuser, daylight-balanced neutral colour, gentle fill from the right and a soft natural contact shadow under the base. Camera at product height with an 85mm lens at f/8 so the whole product is sharp, background softly out of focus. Clean, uncluttered e-commerce composition.${styleClause}`
  );
}

function fallbackAnalysis(params: PromptEnhancerParams): ProductAnalysis {
  return {
    scenePrompt: fallbackScenePrompt(params),
    inventory: null,
    productBoxes: params.imageBuffers.map(() => null),
  };
}

function alignBoxes(raw: unknown, photoCount: number): (ProductBox | null)[] {
  const list = Array.isArray(raw) ? raw : [];
  return Array.from({ length: photoCount }, (_, i) => sanitizeProductBox(list[i]));
}

function sellerContext(details: CategoryDetails | undefined): string {
  if (!details || details.category === "general") return "";
  if (details.category === "clothing") {
    const c = details.clothing;
    return `Category: clothing. Model the seller wants: ${c.ageGroup} ${c.modelGender}, ${c.modelSize} build, ${c.fit} fit${
      c.garmentType ? `; garment: ${oneLine(c.garmentType)}` : ""
    }${c.occasion ? `; occasion: ${c.occasion}` : ""}.`;
  }
  if (details.category === "jewellery") return `Category: jewellery (${details.jewellery.piece}).`;
  return "Category: electronics.";
}

/** PART 4: category styling, chosen from THIS product. Empty for general (today's prompt). */
function stylingPart(params: PromptEnhancerParams): { shape: string; rules: string } {
  const details = params.categoryDetails;
  if (!details || details.category === "general") return { shape: "", rules: "" };
  const common =
    "Every value is chosen from THIS product's own colours, material, style and use - never a fixed default. Plain photographic language, no banned words, no text or graphics in any scene.";
  if (details.category === "clothing") {
    return {
      shape: ', "styling": {"modelStyling": string, "backdropTone": string}',
      rules: `PART 4 - styling (clothing). ${common}
- modelStyling: what the model wears besides this garment (plain, neutral, secondary pieces that suit this garment and its occasion - never another branded or patterned item that competes with it), styled like a premium fashion lookbook. Describe ONLY the outfit and accessories - NOT the pose (the pose is set separately). 1-2 sentences.
- backdropTone: one plain seamless studio backdrop colour that flatters this garment's colours (e.g. "warm light grey").`,
    };
  }
  if (details.category === "jewellery") {
    return {
      shape: ', "styling": {"fabricA": string, "fabricB": string, "outfitNote": string}',
      rules: `PART 4 - styling (jewellery). ${common}
- fabricA and fabricB: two clearly CONTRASTING fabric surfaces (fabric type + colour) that flatter this piece's metal and stones, for close-up still-life shots (for example a rose-gold piece with pink stones might suit blush satin; an oxidised or antique piece might suit raw linen or deep velvet - decide for this piece).
- outfitNote: neckline, hair and outfit for the model so that this ${details.jewellery.piece} is clearly visible and flattered. 1 sentence.`,
    };
  }
  const groups = params.featureGroups?.length ? params.featureGroups : [[]];
  const list = groups.map((g, i) => `Panel ${i + 1}: ${g.length ? g.map((f) => oneLine(f)).join("; ") : "overall product"}`).join("\n");
  return {
    shape: ', "styling": {"panelScenes": string[], "inUseScenes": string[]}',
    rules: `PART 4 - styling (electronics). ${common}
- panelScenes: exactly ${groups.length} brief(s), one per panel below, in order. Each is a scene with THIS product on one side and a clean, softly lit, uncluttered empty area on the other side (for text added later), background colour matched to the product's colours, and a setting that relates to that panel's feature. Never put text, numbers, icons or screens with text in the scene. 1-2 sentences each.
${list}
- inUseScenes: 3 different briefs of this product in real everyday use (e.g. held in a hand, on a desk, in a bag), all clearly different from each other. No text. 1-2 sentences each.`,
  };
}

function buildAnalysisPrompt(params: PromptEnhancerParams, photoCount: number): string {
  const styling = stylingPart(params);
  const context = sellerContext(params.categoryDetails);
  const exclude = oneLine(params.excludeFromProduct);
  return `You are a careful e-commerce product inspector and a commercial product photographer.
The ${photoCount} attached photo(s), labelled "Photo 1".."Photo ${photoCount}", show ONE product, possibly from several angles.
Product title (context for naming the category only): ${oneLine(params.userTitle) || "Product"}
Product description (context only): ${oneLine(params.userDescription) || "N/A"}
Seller's style direction for the scene: ${oneLine(params.userPrompt) || "High-end clean e-commerce studio background"}${context ? `
${context}` : ""}

Return ONLY a JSON object with this exact shape:
{"scenePrompt": string, "inventory": {"category": string, "material": string, "colours": string[], "details": string[], "counts": [{"item": string, "count": number}], "exactText": string[], "wear": string[], "smallPrint": boolean}, "productBoxes": [{"x": number, "y": number, "width": number, "height": number} or null, one entry per photo in order], "lifestyleScenePrompt": string, "styledScene": {"setting": string, "surface": string, "whyItFits": string}${styling.shape}}

PART 1 - INVENTORY (what is physically on the product):
- Use ONLY what you can see in the photos. The title and description are never a source of details - they only help you name the category.
- List only what is clearly visible. If you are not sure about something, leave it out. Omitting is always better than guessing.
- category: short product type (e.g. "backpack", "scientific calculator"). material: the main visible material.
- colours: the main colours with where they appear (e.g. "black body", "light-blue stripe on the front panel"). Max 6.
- details: distinctive visible features with their position. Describe positions and orientation relative to the product's OWN panels, seams and edges (e.g. "stripe runs down the front panel from the top seam, left of centre"), never relative to the image frame - photos are often taken at an angle, which can make a vertical stripe look diagonal. Max 12.
- counts: only distinct parts you can count with certainty and that number 10 or fewer (zip pulls, pockets, straps, buttons, card slots). Never count repeated elements such as keys, strap links, teeth, rivets, stitches or holes, and skip anything partly hidden. Max 10.
- exactText: printed or embossed text you can read with complete certainty, copied verbatim character for character with its exact capitalisation, including model numbers. If even one character is uncertain, leave that whole string out. Never include text shown on a screen or display (it changes). Max 12.
- smallPrint: true if the product carries lots of small printed text beyond its main brand name and model number - for example key or button legends, ingredient or nutrition lists, dense labels, scales or fine print. false otherwise.
${exclude ? `- The seller says this is NOT part of the product - never list it or its text anywhere: ${exclude}
` : ""}- Loose items that are not part of the product - cards, cash, papers, tags, packaging, or anything placed inside or on it - are NOT part of the inventory. Never list them anywhere.
- wear: visible signs of use or damage (scuffs, scratches, peeling print, fading, frayed edges). Max 8.

PART 2 - productBoxes: for each photo, in the same order, a tight normalized box (0..1, x/y = top-left corner, width/height as fractions of the photo) that contains the ENTIRE product and nothing it does not need, measured carefully against the photo's edges. Use null if you are unsure.

PART 3 - scenePrompt: the brief for ONE styled photo of THIS exact product, designed from the product itself. Never a generic, default or one-size-fits-all look.
- First decide, from what you see: what this product is, its real size, material and colour palette, who buys it, and where it is actually used, worn or kept. Then choose ONE real, everyday place where a buyer would naturally see this specific item, and the real surface it stands or rests on there. A different product must get a different scene.
- Describe ONLY the scene: setting, surface, background, lighting, mood and composition. Do NOT describe the product's parts, features, contents, materials or details - the reference photos are the only source of truth for the product.
- TRUE SCALE: the product appears at its real size relative to the surface and any background objects, standing or resting the way it is really used.
- The setting's colours complement the product's own colour palette so the product stands out.
- BANNED: pedestals, plinths, podiums, marble or stone slabs, display stands, floating products, abstract or computer-generated gradient backdrops.
- Do NOT specify a camera angle around the product or which side of the product is shown.
- NEVER introduce any object that touches, is inside, or is attached to the product (no items in pockets or holders, no accessories, no props leaning on or resting against it).
- Features in the title/description describe what the product CAN do; never depict them being used (holders stay empty, bags stay closed as photographed, nothing placed in pockets).
- Props only in the background, clearly separated from the product. Zero clutter.
- Lighting: soft key light from camera-left, daylight-balanced neutral colour (to stay consistent with the rest of the set), soft fill, clean soft contact shadow under the base.
- State camera height, lens and aperture in plain photo terms (e.g. "camera at product height, 85mm lens at f/8").
- Use plain photographic language. Never use these words: 8K, 4K, UHD, award-winning, hyper-realistic, photorealistic, pristine, masterpiece, ultra-detailed, cinematic, render, rendered, CGI, 3D.
- 2 to 4 sentences.
- styledScene: {"setting": the place, "surface": what the product rests on, "whyItFits": one short sentence on why this place suits THIS product}.
- lifestyleScenePrompt: a SECOND brief following every rule above, for a clearly DIFFERENT real place and surface where the same product is used. 2 to 3 sentences.${styling.rules ? `

${styling.rules}` : ""}`;
}

/**
 * One vision call that returns the scene prompt, a must-keep inventory of what is
 * visible on the product, and a product box per photo. Throws when the analysis fails:
 * without the inventory the fidelity checks are blind, so the listing fails (and is
 * refunded) instead of running on a generic scene. The generic fallback is only used
 * with AI_OFFLINE_FALLBACK in local development.
 */
export async function analyzeProductPhotos(params: PromptEnhancerParams): Promise<ProductAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.includes("YOUR_OPENAI_API_KEY") || apiKey === "sk-mock-key") {
    if (aiOfflineFallbackAllowed()) return fallbackAnalysis(params);
    throw new Error("OpenAI is not configured (OPENAI_API_KEY)");
  }

  const photos = params.imageBuffers.slice(0, MAX_PHOTOS);
  if (photos.length === 0) throw new Error("No product photos to analyse");

  const promptText = buildAnalysisPrompt(params, photos.length);
  const imageParts = photos.flatMap((buf, i) => [
    { type: "text" as const, text: `Photo ${i + 1}` },
    {
      type: "image_url" as const,
      image_url: {
        url: `data:image/jpeg;base64,${buf.toString("base64")}`,
        // "high" is needed to read model numbers and small print (slightly more input tokens).
        detail: "high" as const,
      },
    },
  ]);

  const startTime = Date.now();
  try {
    const openai = new OpenAI({ apiKey });
    const response = await openai.chat.completions.create(
      {
        model: PRODUCT_ANALYSIS_MODEL,
        messages: [{ role: "user", content: [{ type: "text", text: promptText }, ...imageParts] }],
        response_format: { type: "json_object" },
        max_tokens: 2000,
        temperature: 0.2,
      },
      // A failed analysis now fails the listing, so ride out brief blips (429/5xx/timeouts)
      { timeout: ANALYSIS_TIMEOUT_MS, maxRetries: ANALYSIS_MAX_RETRIES }
    );

    const raw = response.choices[0]?.message?.content?.trim() || "";
    trackAIGeneration({
      provider: "openai",
      model: PRODUCT_ANALYSIS_MODEL,
      input: promptText,
      output: raw,
      inputTokens: response.usage?.prompt_tokens,
      outputTokens: response.usage?.completion_tokens,
      latencySeconds: (Date.now() - startTime) / 1000,
    });

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Unexpected product analysis reply");
    }

    const scene =
      typeof parsed.scenePrompt === "string"
        ? stripBannedWords(parsed.scenePrompt).slice(0, MAX_SCENE_CHARS).trim()
        : "";

    if (!scene) throw new Error("Product analysis returned no scene prompt");

    const lifestyle =
      typeof parsed.lifestyleScenePrompt === "string"
        ? stripBannedWords(parsed.lifestyleScenePrompt).slice(0, MAX_SCENE_CHARS).trim()
        : "";

    return {
      scenePrompt: scene,
      lifestylePrompt: lifestyle,
      styledScene: sanitizeStyledScene(parsed.styledScene),
      styling: sanitizeCategoryStyling(parsed.styling),
      inventory: sanitizeInventory(parsed.inventory),
      productBoxes: alignBoxes(parsed.productBoxes, params.imageBuffers.length),
    };
  } catch (err) {
    trackAIGeneration({
      provider: "openai",
      model: PRODUCT_ANALYSIS_MODEL,
      input: promptText,
      output: "",
      latencySeconds: (Date.now() - startTime) / 1000,
      isError: true,
      errorMessage: String(err),
    });
    console.warn("Product photo analysis failed:", err);
    if (aiOfflineFallbackAllowed()) return fallbackAnalysis(params);
    throw err;
  }
}

/** Compatibility wrapper: the scene prompt only. */
export async function enhancePromptWithVision(params: PromptEnhancerParams): Promise<string> {
  return (await analyzeProductPhotos(params)).scenePrompt;
}
