# Plan: Category listings, image quality, bug fixes, admin hardening

Status: **APPROVED decisions (section 2), ready for Wave 0.**
Owner: Yashovardhan. Written 2026-11-01, decisions recorded 2026-11-01.

This plan is written so any agent can pick up one workstream and run it without extra context.
Read sections 0–3 in full before touching code, then only your own workstream.

---

## 0. Ground rules (every agent, no exceptions)

1. **Never `git add` / `commit` / `push`** (AGENTS.md). Leave changes in the working tree. The owner commits.
2. **Nothing that works today may break.** Old listings (no `category` field) must render, re-edit, regenerate cards, and download exactly as before. Every new DB field is optional with a default that reproduces today's behaviour.
3. **The current image pipeline is the baseline, not a draft.** The pieces are inventory → `PRODUCT_LOCK` → Gemini → deterministic checks → gpt-4.1 judge → targeted fix loop. Extend it and do not replace it. Any prompt change must beat or tie the current output on the eval set (section 4) before it ships.
4. **Credits follow cost.** Anything that adds a Gemini or OpenAI call must update **both** `packages/services/credit.service.ts` and `apps/web/lib/pricing.ts` (they mirror each other and a parity test guards them), plus the admin cost estimate in `packages/trpc/server/routes/admin/route.ts`.
5. **Bilingual.** Every user-facing string needs `isHi ? "…" : "…"` (or the `t` object), matching the surrounding code.
6. **Verify before reporting done.** This machine OOMs on parallel turbo, so run per package with `--concurrency=1`:
   `pnpm turbo run check-types lint test --concurrency=1 --filter=<pkg>`, then `pnpm --filter web build` for web changes.
   UI changes are checked in the running app with the `run` skill at 375px (mobile) and 1280px.
7. Report honestly: what changed, what was verified, what was not.

## 1. Current-state findings (root causes already diagnosed)

| # | Report | Root cause (file) | Status |
|---|---|---|---|
| B1 | Logo collides with "Home" | Brand `<Link>` is `min-w-0 shrink` but its text is `whitespace-nowrap`, so between `lg` (1024) and ~1280px the box shrinks and the text overflows into the nav ([Navbar.tsx:76](../../apps/web/components/layout/Navbar.tsx)) | To fix |
| B2 | Tour has double skip/back/close buttons | Akash already rewrote the tour on 2026-10-29 (`8f52025`, single Skip, `showCloseButton={false}`). The owner probably tested before that | **Verify only**, then polish alignment |
| B3 | Share button | Logic is sound (native share with files, then a re-tap toast, then a desktop fallback). Risks: the desktop fallback fires several downloads in a row (Chrome blocks the 2nd+ without permission), and a Hindi title gives the file name `peshkar-1.jpg` | Test on Android, iOS and desktop, then fix what fails |
| B4 | "Take photo" opens the gallery | The camera `<input capture>` is **nested inside the dropzone div that has `onClick={openFilePicker}`**. `cameraInput.click()` bubbles up to the dropzone, which opens the gallery picker and supersedes the camera ([generate/page.tsx:719-799](../../apps/web/app/app/generate/page.tsx)) | To fix |
| B5 | Download button | The proxy `/api/download` only allows R2 hosts plus `R2_PUBLIC_URL`. If the web container's env lacks `R2_PUBLIC_URL`, assets-worker URLs get a 403 | Test end to end in prod-like env and fix |
| B6 | Wear and tear is exaggerated | With `keepWear`, the judge fails images where wear is "removed **or reduced**" but **never fails exaggerated or added wear**, so every fix round pushes toward more damage. The prompt also says "keep every visible sign", with no "do not add or amplify" ([fidelity-check.service.ts](../../packages/services/ai/fidelity-check.service.ts) `wearRule`, [gemini.service.ts](../../packages/services/ai/gemini.service.ts) `PRESENT_WITH_WEAR`) | To fix |
| B7 | HEIC unsupported | **Active bug.** The installed sharp (0.35.4, prebuilt libvips) decodes HEIF only for AV1 (`.avif`), not the HEVC `.heic` iPhones produce. An iPhone HEIC upload passes validation, then `optimizeForAi` throws in the worker, so the listing fails and is refunded. The browser also cannot preview HEIC (Chrome) | To fix (option in 2.1) |
| B8 | Stone/marble 2nd image looks fake | `studio_premium` prompt hard-codes "sculpted stone pedestal (travertine, honed stone or matte ceramic)" ([gemini.service.ts](../../packages/services/ai/gemini.service.ts) `buildSceneText`) | To redesign |
| B9 | Admin dashboard reachable | `/admin` is behind sign-in only. The page renders for any signed-in user (only its tRPC data calls are blocked by `role === "admin"`) | To fix |
| B10 | Raw technical errors shown | `GenerationProgressCard` prints `errorMessage` (e.g. "Gemini produced 1 of 2 studio images: 429…") | To fix |

Reference material: `C:\Users\yasho\Downloads\To Improve project\` has clothes (17 listings), electronics (17) and jewellery (15). **`general/` is empty.** Contact sheets are in the session scratchpad. Patterns observed:

- **Clothes:** a real model on a plain light-grey, off-white or beige seamless backdrop. The set is front full-body, back full-body, 3/4 turn, a chest-up detail (collar/buttons), and a fabric or weave close-up. Some add one warm lifestyle set (cane chair, plant). Kids wear is on kid models. Size charts are common.
- **Electronics:** a hero on white, then **feature panels** (headline, product render, 3–5 icon or line callouts), a dimensions diagram, "what's in the box", and an in-hand or in-use lifestyle shot. Front and back are often shown together in one frame for phones and small gadgets.
- **Jewellery:** white main plus a second white angle, worn on a model in close-up (ear, neck, finger, wrist), a wider worn shot, and the piece resting on **silk or satin** (blush, peach, ivory) or **dark velvet**. A dimensions diagram is common.

## 2. Owner decisions (DECIDED 2026-11-01, do not re-open)

**2.1 HEIC and other formats: option C (both).** sharp here reads JPEG, PNG, WebP, GIF (first frame), TIFF, AVIF and SVG. It cannot read HEVC-HEIC, BMP, RAW/DNG or JPEG-XL.
- **Client (primary):** lazy-load a WASM HEIC decoder (e.g. `heic-to` / libheif-js, ~1–2 MB, loaded only when a HEIC is picked). Turn *every* browser-decodable image (BMP, AVIF, GIF…) into JPEG via canvas before upload, so previews work and uploads are smaller.
- **Server (safety net):** in the worker, if sharp fails and the magic bytes say HEIC, decode with `heic-convert` (pure WASM, no native build) and continue. This catches old cached clients and API use.
- Drop `image/heic` from `accept` (Safari 17 renaming bug) and let iOS transcode where it does.

**2.2 Kit pricing: category kits cost a FIXED 7 credits.** Clothing, jewellery and electronics kits always make their 6-image shot list for **7 credits flat**, whatever the photo count. **Pro on a category kit is +2 flat (7 → 9)**, because Pro upgrades only the `studio_white` slots and every category kit has exactly 2 of them. The photo-count surcharge would over-charge (e.g. +5 for 2 Pro images). The **general** kit keeps today's formula **and** today's Pro surcharge (5/6/7 by photo count, +1 per photo clamped 1..5), so nothing existing changes price (confirmed by the owner). Quick stays 2 credits (+2 Pro) for every category.
- Final table: Quick any category 2 / Pro 4 · general kit 5/6/7 / Pro +1 per photo (1..5) · clothing/jewellery/electronics kit 7 / Pro 9.
- The UI explains the price on category kits: "6 images incl. model/feature shots".
- Implement as `calculateGenerationCredits(type, imageCount, qualityMode, category = "general")` and `calculateProQualitySurcharge(type, imageCount, category = "general")` (returns 2 for a non-general kit). With the default, results are identical to today, and a test pins every old combination plus the new ones (category kit 1–5 photos = 7, Pro = 9).
- Mirror it in `apps/web/lib/pricing.ts` and the parity test. Update the admin cost estimate.

**2.3 Quick listing outputs per category: AGREED** (2 images, 2 credits, same as today):

| Category | Image 1 | Image 2 |
|---|---|---|
| General | White studio (unchanged) | New product-specific styled shot (B8 redesign, see E2) |
| Clothes | Garment on pure white (`studio_white`), flat or ghost-mannequin front | Model wearing it, front, full body |
| Jewellery | White studio | Worn on model, close-up |
| Electronics | White studio | Feature panel (product scene + seller's features overlaid as text) |

**2.4 Electronics text: our renderer writes it.** Gemini renders a **clean scene with empty space and no text**, then our existing Pango renderer (the card fonts) writes the seller's features. No Gemini-drawn text, because it garbles and invents specs.

**2.5 Model look (REVISED 2026-11-01 after the first eval): attractive, cool professional fashion models, no ethnicity requirement**, matching the chosen gender, age and size, in real lookbook poses (weight on one leg, hand in pocket, angled body) - never the stiff arms-at-sides stance. Children: natural, cheerful catalogue poses only, never beauty descriptors. No extra "look" field.

**2.6 Admin env: `ADMIN_EMAIL_1` and `ADMIN_EMAIL_2` only.** The DB `role` field is no longer trusted for access, and both empty means nobody is admin.

**2.8 Stickers, IMEI and serial labels (DECIDED: this product only).** The test phone's back carries a regulatory sticker with IMEI/serial numbers. Owner decision: treat that sticker as not part of the product **for this eval product only**. **No global pipeline rule.** Implementation: the eval script takes a per-run `--excludeFromProduct "regulatory sticker with IMEI/serial/barcodes on the back"` note, which is added to the analysis prompt and the judge for that run only. Printed branding ("Redmi", "50MP OIS") stays exact. Production behaviour is unchanged. (Known consequence, flagged to the owner: a real seller's phone photo with such a sticker will still have its numbers reproduced.)

**2.7 Landing page: the watch is the last stock image.** The headphones and leather-bag images are no longer used anywhere (all bags on the landing page are the owner's own). Only an old attribution comment still mentions them. Swap the watch for the trolley card, then delete the unused stock files and the Unsplash attribution comment (see A5).

---

## 3. Shared contracts (Wave 0, lead agent only, must land first)

Everything in Waves 2–3 depends on these names. Nobody else edits these definitions; ask the lead to change them.

**3.1 Types: new file `packages/services/category/category.ts`** (exported from `packages/services/index.ts`)

```ts
export type ProductCategory = "general" | "clothing" | "jewellery" | "electronics";

export interface ClothingDetails {
  modelGender: "female" | "male" | "unisex";          // unisex = pick from garment
  ageGroup: "baby" | "kid" | "teen" | "adult" | "senior"; // baby 0-2, kid 3-12, teen 13-17
  modelSize: "slim" | "regular" | "plus";
  fit: "slim" | "regular" | "relaxed" | "oversized";
  garmentType?: string;   // free text, optional ("kurti", "polo t-shirt")
  occasion?: "everyday" | "office" | "festive" | "party" | "sports";
}
export interface JewelleryDetails {
  piece: "ring" | "necklace" | "pendant" | "earrings" | "bracelet" | "bangle" | "anklet" | "hair" | "set" | "other";
}
export interface ElectronicsDetails {
  features: string[];     // REQUIRED: 1..6 seller-written, each <= 60 chars, printed verbatim on panels
}
export type CategoryDetails =
  | { category: "general" }
  | { category: "clothing"; clothing: ClothingDetails }
  | { category: "jewellery"; jewellery: JewelleryDetails }
  | { category: "electronics"; electronics: ElectronicsDetails };

export type ShotKind =
  | "studio_white" | "studio_premium" | "lifestyle" | "custom"   // existing, unchanged meaning
  | "model_front" | "model_back" | "model_three_quarter"
  | "fabric_closeup"
  | "worn_closeup" | "worn_wide"   // jewellery on model
  | "on_fabric"              // jewellery on silk/satin/velvet
  | "feature_panel"          // electronics: Gemini scene + overlay text
  | "front_back_composite";  // electronics: sharp composite of two white shots, 0 Gemini calls
```

**Every category's first image is a classic pure-white (#FFFFFF) marketplace shot, and it is always `variationType: "studio_white"`.** There is deliberately no separate "garment_white" kind. The clothing white shot is a `studio_white` with a clothing-specific scene text (flat lay or ghost mannequin, unfolded, front or back). Reusing the name keeps every existing white behaviour working with zero new code paths: `finishWhiteShot` (border-connected whitening), the `background_not_white` check, the Pro upgrade (Pro applies to `studio_white` slots), the card default in `pickCardSourceImage`, and `finishReEdit` keeping white finishing. Only `buildSceneText` branches on category for this kind. A test asserts that the first planned shot of every category × type is `studio_white`.

Jewellery piece type is needed because "worn" means ear vs neck vs finger vs wrist. That makes it a one-tap form, nothing more.

**3.2 DB: `packages/database/models/listing-object.model.ts`.** Add optional `category` (enum, default `"general"`), `categoryDetails` (Mixed, validated in tRPC), and `cardSourceImageId?: ObjectId`. `IGeneratedImage.variationType` stays a `string` and new values are `ShotKind`s. Mirror the types in the DB package (it must not import services, same as `IProductInventory`).

**3.3 tRPC: `generate.startGeneration` input.** Add `category` (default `"general"`) and a zod discriminated union for `categoryDetails`. Validate electronics `features`: trimmed, blanks dropped, then **at least 1 required** (owner decision: no feature panel without seller text) and at most 6 items of ≤60 chars. A missing feature is rejected with a user-safe bilingual message before any credit is charged. Clothing enums are strict. Omitted fields must give exactly today's behaviour.

**3.4 Shot planner: `planListingShots(category, type, photoCount): ShotPlan[]`** next to `planStudioShots`, which stays untouched and is what `general` calls. `ShotPlan = { kind: ShotKind; sourceIndex: number; geminiCalls: 0 | "slot" }`.

Wave 0 acceptance: types compile across all packages, old listings load, `startGeneration` without `category` behaves byte-for-byte as today (assert with a unit test on `planListingShots("general", …)` equal to `planStudioShots(…)`).

## 4. Image eval harness (Wave 0, lead agent, guards "don't downgrade")

`packages/services/scripts/eval-images.ts` runs the real pipeline on a fixed photo set and writes outputs plus one contact sheet per run to the scratchpad (never R2/DB). Flags: `--category`, `--shot`, `--keepWear`, `--photos <dir>`, `--maxCalls <n>` (hard stop on Gemini calls), `--dry-run` (prints the prompts and shot plan, 0 calls).

**Fixed test set (owner's real photos): `C:\Users\yasho\peshkar-eval-set\`, OUTSIDE the repo. Never copy it into the repo, R2 or logs: `electronics/phone-back.jpg` shows the IMEI and serial numbers.**

| Folder | Photos | What makes it hard (what the test proves) |
|---|---|---|
| `jewellery/` | jhumka-1 (antique-gold jhumkas with turquoise beads, held in a hand over a floor) | Hand and floor must disappear. Oxidised filigree and the bead count/colour must survive. The worn-on-ear scale must be true |
| `general/` | shoulder-bag-1 (tan leather bag **worn by a person**, gold bow hardware) | The person and dress must be removed with no fabric left behind. The strap is partly hidden. The per-product scene (E2) must suit *this* bag |
| `clothing/` | sweatshirt-front, sweatshirt-back (brown crew-neck, laid wrinkled on a bedsheet) | **Dense small print** (the back has paragraphs, a 10-photo grid and logos), so `smallPrint` should trigger and the note must show. Wrinkles removed, print kept. The back view must use the back photo |
| `electronics/` | phone-front (screen off, **cracked top-left corner**, the photographer reflected in the screen), phone-back (Redmi, "50MP OIS", regulatory sticker) | The screen reflection must not appear. With keepWear on, the crack must stay **the same size** (B6). The sticker decision is 2.8 |

**Budget: ₹51 total for the whole plan (owner, 2026-11-01).** About ₹7.6 per Gemini call incl. the judge, plus ~₹1.5 per analysis. That is **5 runs maximum, 1 Gemini call each**, so set `--maxCalls 1`, which means no fix-retry during evals. Each run's analysis is cached to disk and reused. Use `--dry-run` first, always.

| # | Run | Photo | Approx. cost |
|---|---|---|---|
| 1 | E2 general per-product styled shot | general/shoulder-bag-1 | ₹9 |
| 2 | F clothing `model_front` (Quick) | clothing/sweatshirt-front | ₹9 |
| 3 | F jewellery `worn_closeup` (ear) | jewellery/jhumka-1 | ₹9 |
| 4 | F electronics `feature_panel` with `--excludeFromProduct` (2.8). Features (owner: Redmi Note 14 5G India, model 24094RAD4I; storage from the device label): "50MP Sony main camera with OIS" · "6.67-inch FHD+ AMOLED display, 120Hz" · "MediaTek Dimensity 7025 Ultra 5G" · "5110mAh battery with 45W fast charging" · "128GB storage" · "IP64 dust and splash resistance" | electronics/phone-back | ₹9 |
| 5 | Spare: the B6 wear test (keepWear, `studio_white`) on phone-front, or a re-run of whichever of 1–4 failed | electronics/phone-front | ₹9 |
| | **Total** | | **≈ ₹45, leaving ~₹6 headroom** |

Not covered by the budget (first real test is the owner's own post-release listings, still protected by the judge and refunds): full kits, model_back, fabric_closeup, worn_wide, on_fabric, front_back_composite (0 Gemini calls, so test it free with existing white images).
- Code-only steps (overlay text, composite, pricing, planner) are tested with unit tests and free local renders. Spend nothing on them.
- Every run's contact sheet goes to the owner. Stop and report after each run, and spend nothing more without a go-ahead.

---

## 5. Workstreams

File ownership prevents agents from colliding. If you need a file owned by someone else, stop and ask the lead.
Each agent runs in its own git worktree (`isolation: "worktree"`), and the lead merges.

### Wave 1: independent fixes (run in parallel right after Wave 0)

#### A. Web bug-fix agent
Skills: `run` (verify at 375px and 1280px), `code-review` (medium) at the end.
Owns: `components/layout/Navbar.tsx`, `components/onboarding/OnboardingTour.tsx`, `lib/share.ts`, `lib/download.ts`, `app/api/download/route.ts`, `components/landing/**`, card template list files.
1. **B1 Navbar:** make the brand link `shrink-0`, hide the subtitle below `xl`, and move the desktop nav breakpoint from `lg` to `xl` (or collapse the language/theme controls into the menu between `lg` and `xl`). Check 1024, 1100, 1280 and 1440px in EN **and** HI (Hindi labels are wider).
2. **B2 Tour:** reproduce on desktop at the current HEAD first. If there are no duplicates, only fix alignment (footer back/next/dots on one baseline, fixed widths that don't clip "पिछला"/"अगला"). If duplicates do appear, check that `OnboardingTour` is mounted once (`providers/global.tsx`) and that the dialog's built-in close isn't rendered.
3. **B3 Share:** test Android Chrome, iOS Safari and desktop Chrome. Desktop fallback: download **one ZIP** (or share a single image) instead of N sequential downloads. Use a transliterated or `listing-<id>` file base name when the title has no Latin letters.
4. **B5 Download:** confirm `R2_PUBLIC_URL` reaches the web container (`.env.production`, `next.config.js` reads it at build time, so it is needed at **build** too). Add a clear toast on failure instead of the silent anchor fallback.
5. **Landing (2.7):** replace `demo-watch-white-band.webp` in the WhatsApp, Meesho and Instagram kit demo tabs ([HomePage.tsx](../../apps/web/components/landing/HomePage.tsx) `KIT_DEMO` + three `<img>`s) with `docs/plans/assets/trolley-card.jpg`, converted to WebP (≤150 KB) at `public/images/demo-trolley-card.webp`. The card is 9:16, so render it in a 9:16 or `object-contain` frame without cropping. Replace the smartwatch copy with the owner's trolley text, verbatim:
   - Title: "American Tourister Trolley Bag Fabric Dark Green with Telescopic Handle"
   - WhatsApp caption, IG caption, hashtags, key features, SEO description: exactly as given in the owner's message (stored in section 8 below)
   - Fix the copy bug: the owner's caption says 47% OFF, but the card says 46%. ₹1,599 vs ₹2,999 is 46.7%, which our `normalizePricing` rounds to **47**. Use **47%** in both, or ask the owner.
   Then remove the remaining stock: delete `public/images/demo-watch-white.webp`, `demo-watch-white-band.webp`, `demo-headphones.webp`, `demo-headphones-lifestyle.webp` and `demo-leather-bag.webp` **after** grepping `apps/web` (code, CSS, metadata, OG images, sitemap) to confirm no reference remains. Delete the Unsplash attribution comment block in HomePage.tsx (lines ~31–36). Every image on the landing page must be the owner's real product output.
6. **Remove the wedding card:** drop `utsav-wedding` from `apps/web/lib/card-templates.ts`, delete `public/card-previews/utsav-wedding.jpg`, and in `packages/services/card/card-design.ts` **move it to the retired-template map** (→ the closest festive template) so old listings with `templateId: "utsav-wedding"` still regenerate. Update `card-templates.test.ts`.

#### B. Admin & security agent
Skills: `security-review` at the end (mandatory), `code-review`.
Owns: `apps/web/app/admin/**`, `apps/web/middleware.ts`, `packages/trpc/server/trpc.ts` (only `isAdmin`), `packages/trpc/server/routes/admin/route.ts`, `.env.example`.
1. **404 for everyone else:** remove `/admin(.*)` from `isProtectedRoute` (a sign-in redirect reveals the route exists). Make `app/admin/layout.tsx` a **server component** that calls Clerk `currentUser()`, reads the primary **verified** email, and calls `notFound()` unless it matches `ADMIN_EMAIL_1`/`ADMIN_EMAIL_2` (case-insensitive, trimmed). Signed-out users also get a 404, and the rendered 404 must be the normal `not-found.tsx`.
2. **API:** `isAdmin` checks the same allowlist via the user's email (from the DB user, which is synced from Clerk) and throws `NOT_FOUND`, not `FORBIDDEN`. Put the helper in one shared place (`packages/trpc/server/admin-access.ts`) and use it from the web layout via a server-only import, or duplicate it with a test that pins both.
3. `.env.example`: add `ADMIN_EMAIL_1=` and `ADMIN_EMAIL_2=` with a comment. If both are empty, **nobody** is admin (fail closed).
4. **Stats:** add `paidUsers` (distinct `userId` with a captured payment), `revenueRupees` (exists, rename the label to "Total revenue"), `revenueLast30DaysRupees`, and keep `totalUsers`. Add cards for them in the dashboard.
5. **Grant credits to any user:** `adjustCredits` exists. Make sure search covers email and name across **all** users (paginate) and add a "Grant credits by email" input. Positive amounts only for grants, with a reason required. The ledger entry type is `BONUS`.
6. Tests: allowlist helper (empty env, case, whitespace, unverified email), `getStats` aggregation with a fixture.

#### C. Errors & observability agent
Skills: `code-review`.
Owns: `packages/services/observability.ts`, `components/generate/GenerationProgressCard.tsx`, a new `packages/services/errors/user-error.ts`, and the error paths of the worker processors (coordinate with F: C lands first).
1. Add `errorCode` to ListingObject (`"busy" | "photo_unreadable" | "no_product_found" | "generation_failed"`). `errorMessage` stays for internal use **but is no longer returned to the client**: strip it from `getStatus`, `getResult` and `listing.get` responses.
2. Map known failures to codes (Gemini 429/capacity → busy, sharp decode → photo_unreadable, analysis found no product → no_product_found, everything else → generation_failed). The UI shows a friendly bilingual sentence per code plus the refund note. Remove the `<details>` raw-error block.
3. `captureServerException` already supports `distinctId`. Pass the **Clerk user id** (it matches `posthog.identify` on the web, so events join the person) and add `email`, `listingId`, `stage`, `errorCode` and the raw message as properties. Do this in image-generation, re-edit and card jobs. The web `captureError` also attaches the listing id.
4. Also mask raw errors in re-edit and in toasts that show `err.message` from tRPC (the prod `errorFormatter` already masks 500s; check BAD_REQUEST messages are user-safe).

#### D. Upload & formats agent
Skills: `run` on a real phone if possible (the owner tests iOS), `code-review`.
Owns: `apps/web/lib/upload-image.ts`, the **upload section only** of `apps/web/app/app/generate/page.tsx` (dropzone + inputs, lines ~719-830), `packages/trpc/server/routes/upload/route.ts`, `packages/services/image/sharp.service.ts`.
1. **B4 Camera:** move both hidden `<input>`s **outside** the dropzone div (or `onClick={e => e.stopPropagation()}` on them). Keep `capture="environment"` with `accept="image/*"`. The captured photo goes through the same `compressImage` → presigned PUT → `confirmUpload` path, so it lands in R2 under `uploads/<userId>/`. Test on Android Chrome and iOS Safari.
2. **B7 formats** per decision 2.1: client `normalizeImage(file)` (HEIC via lazy WASM, others via `createImageBitmap` + canvas → JPEG q0.9, max 2000px), then the existing compression. Server: magic-byte sniffing in `optimizeForAi`, and a `heic-convert` fallback before sharp if option C. Allow-list in the upload route: add `image/avif`, `image/gif`, `image/tiff`, `image/bmp` (the client converts them anyway). Fix the `validateImageBuffer` error message that lists only 3 formats.
3. Update the dropzone hint text (EN+HI) with the formats.
4. Tests: a HEIC fixture through `optimizeForAi` (server fallback), unit tests for `normalizeImage` type detection.

#### E. General image-quality agent (prompt work, needs the eval budget)
Skills: none special. The eval harness from section 4 is mandatory, before/after sheets go to the owner.
Owns: `packages/services/ai/gemini.service.ts` (`buildSceneText`, `PRESENT_WITH_WEAR`), `packages/services/ai/fidelity-check.service.ts` (`wearRule`), `packages/services/ai/prompt-enhancer.service.ts` (scene brief rules only).
1. **B6 wear:** (a) `PRESENT_WITH_WEAR` adds: "Wear must stay the same size, position and intensity as in the photo. Do not add new wear, and do not darken, enlarge, spread or exaggerate existing wear. When unsure, show less wear, never more." (b) The judge `wearRule` with keepWear becomes **symmetric**: removed wear = fail, *added or exaggerated* wear = fail, and the issue text names which, so the fix prompt corrects in the right direction. (c) The inventory `wear` list already feeds the prompt. Add "at its original extent" to the injected line. Eval: 3 worn products × keepWear on, compared against the current output.
2. **B8 styled 2nd image (`studio_premium`): designed for THIS product, never a generic look.**
   Owner rule: the scene must come from the specific product in the photo. It must not come from a fixed style, a default surface, or another category's references (no borrowed "soft fabric" or "jewellery" look, no stone, no one-size-fits-all backdrop).
   - **Remove** the hard-coded "sculpted stone pedestal (travertine, honed stone or matte ceramic)" text and every other fixed surface or prop from `buildSceneText("studio_premium")`. It becomes only a thin frame (lighting consistency + real-photo rules) around the product-specific brief.
   - **The brief is written per product by the analysis call** that already runs (`analyzeProductPhotos`, gpt-4.1, no new call, no new cost). Extend PART 3 so the model first reasons from what it sees: what the product is, its size, material, colour palette, who buys it and where it is actually used or kept. It then writes **one** scene where a buyer would naturally see *this* item. Examples of the reasoning, which are **illustrative only and must NOT be copied into the prompt as a menu**: a trolley bag → standing on a hotel-room or airport floor at true height; a steel water bottle → on a gym bench or desk beside a laptop bag strap; a leather wallet → on a wooden dresser beside keys; a calculator → on a student's desk with a notebook. A different product gets a different scene.
   - Scene requirements written into the rules: a real place at **true scale** (the product's real size relative to the surface and props), standing or resting the way it is really used, a contact shadow matching the key light, props only in the background and clearly not part of the product, and colours that complement the product's own palette (like the trolley card's mint-on-green). **Banned:** pedestals, plinths, podiums, marble/stone slabs, floating products, abstract CG gradients, and props touching or inside the product (the existing rule).
   - Add a structured field to the analysis JSON, `styledScene: { setting: string; surface: string; whyItFits: string }`, so the brief is inspectable. Log `whyItFits` to PostHog with the listing so bad scene choices can be reviewed. `scenePrompt` stays as the text sent to Gemini (backward compatible). Sanitize the new strings with the existing `cleanString`.
   - **Judge:** add one check for this shot only: "Is the setting a believable real place for this specific product, at correct scale?" A fail sends a scene-only fix ("change only the background/setting; leave the product exactly as it is"), within the existing 2-call cap.
   - `lifestyle` (Kit) follows the same per-product reasoning but must pick a **different** setting from `studio_premium` in the same listing (pass the first choice in and say "not this one").
   - Eval: at least **5 different general products** (bag, bottle, calculator, footwear, home item), current vs new, and the owner's sign-off. Pass bar: every product gets a scene that obviously belongs to it, and no two products share the same scene. **Do not ship without it.**
3. The offline Sharp composite colours stay untouched.

### Wave 2: categories (after Wave 0 + C have merged)

#### F. Category pipeline agent (services + worker)
Skills: `code-review` (high) at the end. Eval harness per category.
Owns: new `packages/services/category/**`, `packages/services/ai/category-prompts.ts` (new), `packages/services/card/feature-panel.service.ts` (new), the shot loop in `gemini.service.ts` (coordinate with E: E merges first), `apps/worker/src/processors/image-generation.processor.ts`, `credit.service.ts` + `apps/web/lib/pricing.ts` (pricing per decision 2.2: category kits a fixed 7 credits, general unchanged).

**Pipeline invariant (owner requirement): every category runs the SAME pipeline as today.** Category changes only *which shots* are planned and *the scene text per shot*. Each shot still goes: `analyzeProductPhotos` (same single gpt-4.1 call) → `buildProductLock` + inventory block first in the prompt → Gemini (`generateSlot`, same rate limiter/spend cap) → `checkShotQuality` → `checkProductFidelity` → targeted fix loop (same 2/3-call caps) → same refund-on-failure → listing text → cards. Allowed deviations, and only these: (a) `cut_off`/box checks skipped for model/worn/fabric/feature shots; (b) the judge compares only the garment/piece on on-model shots; (c) two code-only steps with no AI, the feature-panel text overlay (its Gemini scene still goes through the full loop) and the front+back composite (built from already-judged white shots). Do not fork `generateSlot` or write a parallel generation path. Pass the shot kind into the existing functions.

**Per-product rule (applies to every category):** category sets the *shot list*. The *scene, styling, model outfit, fabric colour and props* are chosen per product from the analysis of its own photos, using the same reasoning as E2. Nothing is a fixed default. The prompt builders below give structure, and every slot marked [from analysis] is filled from the product.

1. **Shot lists** (`planListingShots`). Kit = 6 images for 7 credits (2.2), Quick per 2.3:

   | Category | Kit shots (in order) | Required photos |
   |---|---|---|
   | general | today's `planStudioShots` | 1–5 (unchanged) |
   | clothing | studio_white (front photo, garment flat/ghost), studio_white (back photo, garment flat/ghost), model_front, model_back, model_three_quarter, fabric_closeup | 2–5; photo 1 = front, photo 2 = back |
   | jewellery | studio_white, studio_white (2nd photo, or a 2nd angle of photo 1), worn_closeup, worn_wide, on_fabric, on_fabric (a contrasting 2nd surface) | 1–5 |
   | electronics | studio_white (front), front_back_composite *or* studio_white (2nd angle), feature_panel × 3, lifestyle (in hand / in use, no text) | 1–5; photo 2 = back if given |

2. **Prompts** in `category-prompts.ts`, one builder per `ShotKind`, always prefixed by the existing `buildProductLock` + inventory block (fidelity first, exactly like today):
   - `model_*`: "Dress a real Indian [ageGroup] [gender] model of [size] build in THIS exact garment, worn with a [fit] fit. Garment colour, print, neckline, sleeves, buttons, pockets, logos, hem and length must match the reference exactly. Full body, natural relaxed pose, hands not covering the garment." Backdrop tone, styling of the non-product pieces (bottoms, shoes, dupatta, accessories) and pose mood are [from analysis] to suit *this* garment and occasion (a festive kurta is styled differently from a gym tee). They stay plain and secondary, never another product. Back view uses the back photo as the *primary* reference.
   - **Kids/baby:** fully clothed, catalogue pose only, neutral expression or smile, standing or seated, plain studio, never stylised or adult-styled. Hard-coded, not configurable.
   - `fabric_closeup`: a macro of the real weave, knit or print from the crop, flat and evenly lit. **No text** (the reference "PREMIUM VISCOSE" headers come later as an overlay option if wanted).
   - `worn_closeup` / `worn_wide`: body part from `piece` (ear, neck, finger, wrist, ankle, hair). Real skin texture, the piece at true scale (no oversizing, a common Gemini failure), simple neutral outfit.
   - `on_fabric`: the fabric type and colour are [from analysis], picked to flatter *this* piece's metal and stones (e.g. rose-gold with pink stones → blush satin; oxidised silver → raw linen; kundan/temple gold → deep maroon or green velvet). The 2nd `on_fabric` shot must use a clearly contrasting surface. The piece rests naturally with a contact shadow, macro lens, shallow focus.
   - `feature_panel`: Gemini makes a **no-text** scene with the product on one side and a clean, softly lit empty area on the other (composition alternates left/right/top per panel). The background colour and setting are [from analysis], matched to the product's own colours and to the feature on that panel (e.g. a battery-life panel → the product in a travel bag scene). Panel text colours are computed from the background for contrast. Then `feature-panel.service.ts` renders the headline and 1–2 seller features per panel with the card Pango fonts (Poppins/Tiro Devanagari), plus a simple icon dot and a hairline divider. Features are split across the 3 panels; with 1–2 features, make fewer panels and fill the slots with the lifestyle/white alternates. **Text comes only from the seller.**
   - `front_back_composite`: sharp places the two finished white shots side by side on #FFFFFF with even margins. 0 Gemini calls, and only when the back photo exists.
3. **Judge adaptations** (`fidelity-check.service.ts` gets a `shotKind` param; E's wording must be kept):
   - On-model shots: compare the **garment/piece** only. Pass drape, folds from wearing, perspective and partial occlusion by the body. Fail colour, print, neckline, sleeve length, closures, logo/text and added or removed design elements. Also fail if a second product appears or the model wears the product wrongly (an earring on the nose, a ring on the wrong scale).
   - `checkShotQuality` (deterministic): skip `cut_off` and box comparisons for model/worn/fabric/panel shots (the product is meant to be cropped or small there). Keep blur.
   - Composite and overlay steps are code, so no judge is needed (the white shots inside are already judged).
4. **Retry budget** stays at today's caps (2 calls standard / 3 Pro white). Log `attempts` per shot so the admin estimate stays right.
5. **Worker:** read `category`, `categoryDetails`. The text generation call gets the electronics features and clothing details as **seller facts** (allowed in copy) through the existing `sellerFacts` pattern, never as invented specs. Cards still use the white shot unless `cardSourceImageId` (G3) is set.
6. **Re-edit** keeps working on any shot. `finishReEdit` treats only `studio_white` as white, and the other kinds pass through `safeJpeg`.
7. **Tests:** planner tables (every category × type × photo count), prompt builders contain the product lock and contain no hard-coded surface/backdrop words (a test greps the builders for "marble", "stone", "pedestal", "travertine", "plinth"), feature text never comes from the model (snapshot), composite dimensions, pricing: category kit = 7 for 1–5 photos and general unchanged, plus web↔server parity.

#### G. Category UX agent (web)
Skills: `run` (375px first), `code-review`. Use the existing shadcn `components/ui/*` and do not add a UI library.
Owns: `apps/web/app/app/generate/page.tsx` (except D's upload block; D merges first), new `components/generate/CategoryPicker.tsx`, `CategoryForm*.tsx`, `PhotoGuide.tsx`, `ShotPreview.tsx`, `components/listing/ListingDeliverablesTabs.tsx` (card source picker), `apps/web/providers/LanguageContext` strings.
1. **New flow:** type (Quick/Kit) → **category** (4 big tappable cards with icon + one-line example: "Clothes: kurti, shirt, kidswear", and so on) → **photo guide + upload** → details form → generate. Keep refresh-resume (`?listing=`) working.
2. **Photo guide (shown above the dropzone, per category + type):**
   - Clothing Quick: "Lay the garment flat or hang it, fully **unfolded**, **front side** facing the camera, in good light."
   - Clothing Kit: "Photo 1: **front**. Photo 2: **back**. Both unfolded." Label the upload slots "Front" / "Back" / "Extra (optional)".
   - Electronics: "Photo 1: front. Photo 2: back (if it matters)." Slots labelled.
   - Jewellery & General: the short generic tip only.
   - Each guide gets 2 tiny do/don't illustrations (inline SVG, no stock photos) and stays collapsible after first view (remember per user in localStorage, wrapped in try/catch).
3. **Category forms** (only the fields from 3.1, sensible defaults preselected, big chips not dropdowns on mobile): clothing (gender, age group, model size, fit, optional garment type/occasion), jewellery (piece chips), electronics (feature list: the first input is **required** and marked so, up to 6 with "+ add feature", hint "Add at least 1 feature. The more you give, the better your listing", 60-char counter, Generate disabled with an inline reason until 1 feature is filled), general (unchanged).
4. **ShotPreview:** before paying, show "You'll get:" with 2 or 6 labelled thumbnails/icons of the shot list and the exact credit cost from `lib/pricing.ts` (category kits: 7 credits flat, so tell the user "6 images, 7 credits, any number of photos").
5. **G3 card source picker:** on the listing page, a "Make cards from this image" action on every generated image (and in the regenerate-cards dialog, a thumbnail picker). API: `card.regenerateCards` gains optional `sourceImageId`, validated as belonging to the listing and `isLatest`, persisted as `cardSourceImageId`. `pickCardSourceImage` prefers it. Same rate limit, no credit cost (unchanged).
6. **Mobile polish pass** on generate + listing pages: sticky bottom CTA with the credit cost, ≥44px touch targets, no horizontal scroll at 360px, step indicator that fits on mobile, and inline help ("?") next to Pro and keepWear explaining them in one sentence.
7. **Guidance:** extend the onboarding tour with a step about categories, and an empty-state on the dashboard pointing to "Start with a category".

### Wave 3: integration & QA (one agent, after all merges)
Skills: `code-review` (high) on the full diff, `security-review`, `simplify`, `run`.
1. Full verification sequence (section 0.6) for every package.
2. Manual matrix in the running app: 4 categories × Quick/Kit × EN/HI × mobile/desktop, plus an **old listing** opened, re-edited, cards regenerated and downloaded.
3. One paid eval run per category (owner budget), contact sheets attached to the final report.
4. Credit audit: charged credits vs Gemini calls logged for each eval listing, and the admin estimate updated.
5. Final report to the owner: what shipped, the eval sheets, known gaps.

## 6. Order & parallelism

```
Wave 0  Lead: contracts (3) + eval harness (4)
Wave 1  A  B  C  D  E          (parallel; E waits for eval budget)
Wave 2  F (after 0, C, E)   G (after 0, D)   (F and G in parallel; G mocks F's shot list from planListingShots)
Wave 3  QA
```
Merge order inside a wave when files touch: D before G (generate page), C before F (worker error paths), E before F (gemini.service).

## 7. Risks

- **Garment fidelity on models** is the hardest part. The judge and fix loop are the safety net. If a category's eval is poor, ship it behind a flag (`CATEGORY_CLOTHING_ENABLED`) instead of degrading listings.
- Text leaks: printed size tags or measurement text on a seller photo can get "printed" onto the garment. Keep the existing "add no other text" lock.
- Gemini spend cap (Tier 1, $10 per 10 min): a 6-shot kit with retries is ~6–12 calls. Unchanged from today's 6-image kit.
- Children in generated imagery: the hard-coded catalogue-only rules in F2 are not optional.

## 8. Owner-supplied landing copy (use verbatim, except the 46/47% note in A5)

**Title:** Trolley Bag with Telescopic Handle and 4 Wheels
**SEO description:** Fabric trolley bag in dark green with light green trim, telescopic handle, front zip pocket, and 4 wheels for easy mobility.
**Key features:** Smooth rolling 4 wheels for effortless transportation · Telescopic silver handle extends for comfortable pulling · Front pocket with zipper for quick access to essentials · Durable fabric body with contrasting light green trim and stripes
**Keywords:** trolley bag, fabric trolley bag, wheeled travel bag, American Tourister bag, dark green trolley, light green trim bag, travel luggage trolley, सूटकेस ट्रॉली
**Marketplace title:** American Tourister Trolley Bag Fabric Dark Green with Telescopic Handle
**Category:** Bags, Wallets & Belts > Travel Bags
**Marketplace description:** This trolley bag features a durable fabric construction in dark green with light green trim and diagonal stripes. It includes a silver telescopic handle, a front zippered pocket, a top carry handle, and four wheels for easy mobility.
**WhatsApp caption:**
Trolley Bag with smooth 4 wheels and telescopic handle
Easy to carry and durable fabric design
Front zip pocket for essentials
Perfect for travel and daily use
💰 *Price:* ₹1,599 ~₹2,999~ (47% OFF)
**Instagram caption:** Trolley Bag with telescopic handle and 4 wheels / Move easily with sturdy fabric and smooth rolling wheels / Front zip pocket keeps essentials close
**Hashtags:** #TrolleyBag #TravelLuggage #WheeledBag #AmericanTourister #TravelEssentials
Assets: `docs/plans/assets/trolley-card.jpg` (new), `docs/plans/assets/watch-to-replace.png` (the image being replaced).
