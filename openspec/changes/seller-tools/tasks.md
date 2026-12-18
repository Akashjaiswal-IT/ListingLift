# Tasks

## 1. Marketplace rules and image analysis

- [x] 1.1 Create `apps/web/lib/marketplace-image-rules.ts` with Amazon/Flipkart/Meesho rules verified against current seller guidelines (dated); verify with a unit test that every marketplace defines all required fields
- [x] 1.2 Implement the client-side analysis module (background whiteness, product fill, aspect, dimensions, file size, blur) with plain-language results; verify with unit tests on synthetic fixtures (busy bedsheet pattern fails background; compliant white studio shot passes all) and calibrate thresholds on the real example photos plus blurred copies
- [x] 1.3 Implement the client-side resize-and-pad export; verify with a unit test that output dimensions match each marketplace's recommended size and the product is not cropped

## 2. Public checker pages

- [x] 2.1 Build the shared checker component and three routes under `apps/web/app/tools/` with unique metadata (en + hi UI); verify manually signed out that no network upload happens (DevTools network tab)
- [x] 2.2 Wire "Fix in 1 click" to `startPhotoHandoff(file, "checker")`; verify signed-out path lands in the generator with the photo after sign-up
- [x] 2.3 Add the checker pages to `app/sitemap.ts` and a Seller Tools link in footer/nav; verify `/sitemap.xml` lists them and robots allows them

## 3. Free listing copy writer

- [x] 3.1 Add a four-tier quota helper (`peekQuota` / `consumeQuota`, 3/day, 9/week, 27/month, 81/year per user, atomic Lua increment) in `packages/services`; verify with unit tests: each tier blocks at its cap, weekly blocks with daily unused, refused peeks don't increment, consume increments all four, reset times reported
- [x] 3.2 Add an optional `model` option to `generateListingText` (default `gpt-4.1-mini`, used in the API call and both `trackAIGeneration` calls) and a `FREE_WRITER_MODEL` constant (cheapest model that runs the harness unchanged: `gpt-4o-mini` - `gpt-4.1-nano` is retired); verify existing openai.service tests pass unchanged and a new test shows the option reaches the API call
- [x] 3.3 Add a `protectedProcedure` that validates input, peeks the quota, calls the unchanged harness with text-only inputs and `FREE_WRITER_MODEL`, and returns only title, description, bullets and keywords; peek before the AI call and consume only after success; verify with tests for success (all counters +1), each tier's limit hit (no AI call), AI failure and invalid input (no counter change) and signed-out rejection
- [x] 3.4 Spot-check 10 real products (en + hi) with the free model vs the paid model and record results in spotcheck-2026-12-01.md; verify quality is acceptable or switch the constant
- [x] 3.5 Build `/app/tools/title-writer` page with result display, copy buttons, remaining-uses note ("N free uses left today" / which limit applies next) and "Make studio photos for this product" CTA; verify manually in en and hi

## 4. Analytics

- [x] 4.1 Fire `tool_checker_run`, `tool_fix_clicked`, `tool_writer_generated`, `tool_writer_limit_hit` via `lib/analytics.ts`; verify they fire through `trackEvent` (code-level; live PostHog check by owner)

## 5. Integration check

- [x] 5.1 Run lint, check-types, tests and production builds for web and api; then walk the full funnel on desktop and Android: checker (signed out) -> Fix -> sign-up -> generator, and the writer limits via unit tests (the local API needs MongoDB + Redis, which are off on the dev PC - live writer check by owner after deploy)
