/**
 * Image eval harness: runs the REAL pipeline (analysis → product lock → Gemini → checks → judge) on
 * local photos and writes the outputs + a contact sheet to --out. Never touches R2 or the database.
 *
 * Costs real money (~₹7.6 per Gemini call incl. the judge, ~₹1.5 per analysis), so:
 *   - --maxCalls caps Gemini calls PER SHOT (default 1: no fix-retry);
 *   - --dry-run prints the analysis-free prompt plan and spends nothing on images;
 *   - the analysis is cached in --out and reused on re-runs.
 *
 * Example:
 *   pnpm --filter @repo/services exec dotenv -e ../../.env -- tsx scripts/eval-images.ts \
 *     --photos C:/Users/yasho/peshkar-eval-set/jewellery/jhumka-1.jpg \
 *     --category jewellery --type listing_product --shot worn_closeup --out ./eval-out/jewellery
 *
 * Photos stay where they are (the owner's set lives OUTSIDE the repo: phone-back.jpg shows an IMEI).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { optimizeForAi } from "../image/sharp.service";
import { analyzeProductPhotos } from "../ai/prompt-enhancer.service";
import { generateCategoryImages, generateStudioImages, planStudioShots, type GeneratedImageOutput } from "../ai/gemini.service";
import {
  categoryDetailsSchema,
  planCategoryShots,
  splitFeatures,
  type CategoryDetails,
  type ShotKind,
} from "../category/category";
import type { ProductAnalysis } from "../ai/product-inventory";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

const photos = (arg("photos") || "").split(",").map((p) => p.trim()).filter(Boolean);
const category = (arg("category") || "general") as CategoryDetails["category"];
const type = (arg("type") || "listing_product") as "listing_product" | "listing_kit";
const shotKind = arg("shot") as ShotKind | undefined;
const outDir = path.resolve(arg("out") || "./eval-out");
const maxCalls = Number(arg("maxCalls") || "1");
const keepWear = flag("keepWear");
const dryRun = flag("dry-run");
const excludeFromProduct = arg("excludeFromProduct");
const features = (arg("features") || "").split("|").map((f) => f.trim()).filter(Boolean);
const detailsJson = arg("details");

function buildDetails(): CategoryDetails {
  if (category === "general") return { category: "general" };
  const raw =
    category === "electronics"
      ? { category, electronics: { features } }
      : category === "jewellery"
      ? { category, jewellery: { piece: "earrings" }, ...(detailsJson ? JSON.parse(detailsJson) : {}) }
      : {
          category,
          clothing: { modelGender: "male", ageGroup: "adult", modelSize: "regular", fit: "regular" },
          ...(detailsJson ? JSON.parse(detailsJson) : {}),
        };
  return categoryDetailsSchema.parse(raw);
}

async function contactSheet(images: { label: string; buffer: Buffer }[], file: string) {
  const T = 512;
  const tiles = await Promise.all(
    images.map(async ({ buffer }) => sharp(buffer).resize(T, T, { fit: "contain", background: "#888" }).jpeg().toBuffer())
  );
  const sheet = sharp({ create: { width: T * tiles.length, height: T, channels: 3, background: "#888" } });
  await sheet
    .composite(tiles.map((input, i) => ({ input, left: i * T, top: 0 })))
    .jpeg({ quality: 88 })
    .toFile(file);
}

async function main() {
  if (!photos.length) throw new Error("--photos is required (comma-separated paths)");
  if (!Number.isInteger(maxCalls) || maxCalls < 1 || maxCalls > 3) throw new Error("--maxCalls must be 1..3");
  process.env.IMAGE_EVAL_MAX_CALLS = String(maxCalls);
  mkdirSync(outDir, { recursive: true });

  const details = buildDetails();
  const originals = photos.map((p) => readFileSync(p));
  const optimized = await Promise.all(originals.map((b) => optimizeForAi(b)));

  // Plan
  const catShots =
    details.category === "general"
      ? null
      : planCategoryShots({
          category: details.category,
          type,
          photoCount: optimized.length,
          featureCount: details.category === "electronics" ? details.electronics.features.length : undefined,
        });
  const generalPlan = planStudioShots(optimized.length, type === "listing_product" ? 2 : Math.min(optimized.length * 2, 6), type === "listing_kit");
  const kinds: string[] = catShots ? catShots.map((s) => s.kind) : generalPlan.map((s) => s.variation);
  const index = shotKind ? kinds.indexOf(shotKind) : -1;
  if (shotKind && index < 0) throw new Error(`Shot "${shotKind}" is not in the plan: ${kinds.join(", ")}`);
  const indexes = shotKind ? [index] : kinds.map((_, i) => i);
  const panelCount = catShots?.filter((s) => s.kind === "feature_panel").length ?? 0;
  const featureGroups =
    details.category === "electronics" && panelCount ? splitFeatures(details.electronics.features, panelCount) : undefined;

  console.log(`Plan: ${kinds.join(", ")}`);
  console.log(`Running shot(s): ${indexes.map((i) => kinds[i]).join(", ")} with at most ${maxCalls} Gemini call(s) each`);
  console.log(`Max image spend ≈ ₹${(indexes.length * maxCalls * 7.6).toFixed(0)} + analysis ≈ ₹1.5 (cached after the first run)`);
  if (dryRun) return;

  // Analysis (cached)
  const key = createHash("sha1")
    .update(originals.map((b) => createHash("sha1").update(b).digest("hex")).join(","))
    .update(JSON.stringify(details))
    .update(excludeFromProduct || "")
    .digest("hex")
    .slice(0, 12);
  const cacheFile = path.join(outDir, `analysis-${key}.json`);
  let analysis: ProductAnalysis;
  if (existsSync(cacheFile)) {
    analysis = JSON.parse(readFileSync(cacheFile, "utf8"));
    console.log(`Using cached analysis ${path.basename(cacheFile)}`);
  } else {
    analysis = await analyzeProductPhotos({
      imageBuffers: optimized,
      userTitle: arg("title") || "Product",
      categoryDetails: details,
      featureGroups,
      excludeFromProduct,
    });
    writeFileSync(cacheFile, JSON.stringify(analysis, null, 2));
  }
  console.log(`Scene: ${analysis.scenePrompt}`);
  if (analysis.styledScene) console.log(`Why it fits: ${analysis.styledScene.whyItFits}`);
  if (analysis.styling) console.log(`Styling: ${JSON.stringify(analysis.styling)}`);
  if (analysis.inventory) console.log(`Inventory: ${JSON.stringify(analysis.inventory)}`);

  const started = Date.now();
  let outputs: GeneratedImageOutput[];
  if (details.category === "general") {
    outputs = await generateStudioImages({
      originalImages: optimized,
      prompt: analysis.scenePrompt,
      lifestylePrompt: analysis.lifestylePrompt,
      count: kinds.length,
      multiAngle: type === "listing_kit",
      productInventory: analysis.inventory,
      productBoxes: analysis.productBoxes,
      keepWear,
      slotIndexes: indexes,
    });
  } else {
    outputs = await generateCategoryImages({
      originalImages: optimized,
      shots: catShots!,
      details,
      scenePrompt: analysis.scenePrompt,
      lifestylePrompt: analysis.lifestylePrompt,
      styling: analysis.styling,
      productInventory: analysis.inventory,
      productBoxes: analysis.productBoxes,
      keepWear,
      featureGroups,
      excludeFromProduct,
      shotIndexes: indexes,
    });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const report = outputs.map((o, i) => {
    const file = path.join(outDir, `${stamp}-${i + 1}-${o.variationType}.jpg`);
    writeFileSync(file, o.buffer);
    return { file, kind: o.variationType, status: o.fidelityStatus, attempts: o.attempts, issues: o.fidelityIssues ?? [] };
  });
  await contactSheet(
    [{ label: "original", buffer: optimized[0]! }, ...outputs.map((o) => ({ label: o.variationType, buffer: o.buffer }))],
    path.join(outDir, `${stamp}-sheet.jpg`)
  );
  writeFileSync(path.join(outDir, `${stamp}-report.json`), JSON.stringify({ details, kinds, report }, null, 2));
  const calls = report.reduce((n, r) => n + r.attempts, 0);
  console.log(JSON.stringify(report, null, 2));
  console.log(`Gemini calls: ${calls} (≈ ₹${(calls * 7.6).toFixed(0)}), ${((Date.now() - started) / 1000).toFixed(0)}s`);
}

// Exit explicitly: the Gemini rate limiter's Redis client keeps the event loop alive.
main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
