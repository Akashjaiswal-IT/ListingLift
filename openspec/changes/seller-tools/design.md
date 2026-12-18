# Design

## Context

- All API routes today are Clerk-protected; there is a `publicProcedure` but no public business endpoint.
- Rate limiting is Redis-backed with named actions (`packages/services/rate-limit.service.ts`, e.g. `regenerate_text: 20/hour`).
- Listing copy is produced by `generateListingText` in `packages/services/ai/openai.service.ts` (image-aware, many inputs); the writer needs a lighter text-only variant.
- SEO basics exist: `app/sitemap.ts`, `app/robots.ts` (disallows `/app/` and `/api/`), root metadata, `StructuredData.tsx`.
- `signup-photo-handoff` provides `startPhotoHandoff(file, source)`.

## Goals / Non-Goals

**Goals:** zero-cost public checker, cheap capped writer, both funnelling into sign-up and the generator.
**Non-Goals:** checking real marketplace listings by URL, bulk checking, storing checker results, any credit cost for the writer.

## Decisions

1. **Checker runs entirely in the browser** (canvas + simple pixel maths): border/background whiteness by sampling edge pixels, product bounding box by thresholding against white to estimate fill, Laplacian-variance blur estimate on a downscaled copy, dimensions/aspect/file size from the file. This removes the need for any public API, so there is nothing to abuse and no server cost. Alternative: server-side `sharp` endpoint - rejected: would be the first public upload endpoint (abuse, cost, privacy) for no accuracy gain at these heuristics.
2. **Marketplace rules as data** (`lib/marketplace-image-rules.ts`): per marketplace min size, recommended size, aspect, max file size, white-background required, target fill. Values verified against each marketplace's current seller guidelines at implementation time and dated in the file.
3. **Resized download** done client-side on canvas: pad to target aspect with white, scale to recommended size, export JPEG.
4. **One route per marketplace** (`/tools/amazon-image-checker`, `/tools/flipkart-image-checker`, `/tools/meesho-image-checker`) sharing one component, each with its own `metadata`; added to `sitemap.ts`. They live outside `/app/` so robots allows them.
5. **Writer = new `protectedProcedure`** (e.g. `tools.writeListingCopy`) that **reuses the existing listing-text harness unchanged** - same `generateListingText` prompts (`buildPrompts`), JSON output, `sanitizeListingText` (banned-claims filter, price/contact rules), PostHog `trackAIGeneration` and offline fallback (owner decision 2026-12-01). The only difference is the model:
   - Add an optional `model` option to `generateListingText` (default stays `gpt-4.1-mini`, so the paid generation flow and its quality are untouched); the hard-coded model name in the call and both `trackAIGeneration` calls use that option.
   - The writer passes the cheapest OpenAI chat model that runs this harness UNCHANGED, kept in `FREE_WRITER_MODEL`. Implementation finding (2026-12-01): `gpt-4.1-nano` is retired (404), and `gpt-5-nano`/`gpt-5-mini` reject the harness's `temperature: 0.7`, so the constant is `gpt-4o-mini` ($0.15 / $0.60 per 1M tokens, ~2.7x cheaper than the paid `gpt-4.1-mini`). See spotcheck-2026-12-01.md.
   - The writer sends only text inputs (title, features as description, language); no image URLs, prices or seller contact details, so the harness runs text-only.
   - Of the harness output the writer shows only `seoTitle`, `seoDescription`, `keyFeatures` (as bullets) and keywords; WhatsApp/Instagram/Meesho captions stay part of the paid kit.
   - Alternative considered: a separate slim prompt - rejected by owner to keep one proven harness and one set of safety filters.
   - Before shipping, spot-check ~10 real products with the nano model against mini; if quality is clearly unusable, fall back to the next-cheapest model by changing only the constant.

6. **Four-tier usage quota (owner decision 2026-12-01): 3/day, 9/week, 27/month, 81/year per user.** Fails CLOSED when Redis can't be read (unlike checkRateLimit, which fails open), so a free AI feature can't become unlimited. The existing `checkRateLimit` increments on every check (fixed window from first use, `ratelimit:<action>:<userId>`), so calling it four times would count refused requests against the tiers that passed. Instead add a small quota helper in `packages/services`:
   - `peekQuota(userId, tiers)` reads all four counters (no increment) and returns the first exceeded tier with its reset time, plus remaining counts.
   - `consumeQuota(userId, tiers)` increments all four atomically (one Lua script: INCR each key, set EXPIRE only when newly created) **after** the AI call succeeds.
   - Windows: day 86,400 s, week 604,800 s, month 2,592,000 s (30 days), year 31,536,000 s (365 days), each a fixed window starting at the user's first use in that window - same semantics as the existing limiter, so no calendar/timezone handling.
   - Race note: two simultaneous requests can both pass `peek` and both consume, overshooting a tier by at most the concurrency (1-2 uses). Acceptable for a free text tool; the procedure also uses the existing per-user request rate limit to blunt bursts.
   - Effective ceiling: the yearly cap (81 ≈ 6.75/month) binds before the monthly one for steady users; daily/weekly mainly stop bursts. Kept as specified by the owner.
7. **Writer page under the app** (`/app/tools/title-writer`) so existing auth redirect behaviour applies; the public tools hub links to it with a "free with account" badge.
8. **Analytics:** `tool_checker_run {marketplace, failedCount}`, `tool_fix_clicked`, `tool_writer_generated`, `tool_writer_limit_hit`.

## Risks / Trade-offs

- [Heuristic checks give false passes/fails] → wording says "likely" and explains the rule; thresholds tuned on the owner's eval photos plus a few compliant studio images; covered by unit tests on fixture images.
- [Marketplace rules change] → rules file carries a "last verified" date; revisit quarterly.
- [Writer prompt invents claims] → same harness and sanitizer as the paid flow; spot-check outputs during implementation.
- [Cheaper model is weaker at Hindi] → spot-check showed occasional mixed-script bullets in Hindi; acceptable for a free taster (the paid model ignores Hindi mode entirely today - separate issue). Model swap is a one-constant change.
- [Users create many accounts for free writer uses] → at most 81 uses/year/account is low value per account and sign-up already requires email; acceptable.

## Migration Plan

New pages and one new procedure; no data migration. Deploy web + api. Rollback by redeploying previous images; removing the sitemap entries if pages are pulled.
