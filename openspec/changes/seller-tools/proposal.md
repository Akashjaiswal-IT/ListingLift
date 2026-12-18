# Proposal

## Why

Pre-launch, Peshkar needs a free way to bring in sellers who don't know it exists yet. Sellers search for marketplace image rules after rejections and struggle with listing copy, so two free tools can attract them and lead into the paid flow while costing almost nothing. Owner decision (2026-12-01): the photo checker is free and needs no sign-in (it costs nothing and must be indexable for SEO); the title/description writer is free but requires sign-in, with daily/weekly/monthly/yearly limits, because it spends AI money and doubles as a sign-up hook; everything else stays paid.

## What Changes

- New public **Marketplace Photo Checker + Resizer** pages (one per marketplace, e.g. `/tools/amazon-image-checker`): the seller picks a photo and gets a pass/fail checklist against Amazon, Flipkart and Meesho image rules (white background, minimum size, product fill, aspect ratio, file size, blur), plus a free download resized/padded to the marketplace's spec. Every failed check leads to "Fix in 1 click", which uses `signup-photo-handoff` to continue into the generator.
- New **Free listing title & description writer** (signed-in only): seller enters product name and a few features, gets a marketplace title, bullet points and keywords; limited per account to 3 uses per day, 9 per week, 27 per month and 81 per year; uses the same text-generation harness as the paid listing kit, only with a cheaper model (`gpt-4o-mini`; the planned `gpt-4.1-nano` is retired); ends with a CTA to make studio photos.
- A "Seller Tools" entry in the footer/nav and sitemap entries for the public checker pages.
- Funnel analytics: tool used -> signed up -> first generation -> purchase.

## Capabilities

### New Capabilities
- `image-compliance-checker`: checking a product photo against marketplace image rules and producing a spec-compliant resized copy.
- `listing-copy-writer`: free, rate-limited generation of marketplace listing text for signed-in sellers.

### Modified Capabilities
<!-- none -->

## Impact

- New routes in `apps/web/app/tools/*` (public) and the writer under the signed-in app (e.g. `/app/tools/title-writer`)
- New client-side image analysis module in `apps/web/lib/`
- New tRPC `protectedProcedure` for the writer in `packages/trpc`, reusing the OpenAI listing-text service in `packages/services` and a new four-tier usage quota helper
- `apps/web/app/sitemap.ts`, footer/nav links, en + hi copy
- Depends on `photo-handoff-across-signup` for "Fix in 1 click"
