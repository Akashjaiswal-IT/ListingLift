# Proposal

## Why

The live landing page converts below its potential: the hero upload box is fake, there are seven competing CTAs, every example is a bag so clothing/jewellery/electronics sellers bounce, and three sections (See the difference ~690px, How it works ~640px, Your Listing Kit ~710px) are oversized and uneven - about 2.5 desktop screens before pricing and a ~10,700px page on mobile. The owner chose a merge-and-reorder redesign (2026-12-01) to fix both conversion and visual quality in one pass.

## What Changes

- **Real hero upload**: the hero drop box accepts a photo and hands it across sign-up (uses `signup-photo-handoff`).
- **One primary CTA** everywhere ("Upload your photo - free" + "3 free credits · no card · 2 minutes"); "Try a sample photo" is the only secondary.
- **Money-first sub-headline** comparing against photographer cost.
- **Merged "See it / How it works" section**: a compact before/after (max ~420px tall) beside three short numbered steps, with **category chips** (Clothing, Jewellery, Electronics, Bags, General) that switch the example.
- **Category examples from real output**: brown "Natural Science" sweatshirt shown as the full kit (bed photos front + back next to all 6 results), jhumka earrings (phone-in-hand -> white pair + model). Electronics chip only once a real example exists.
- **Compact Listing Kit**: one tabbed panel (~450px) with a smaller 9:16 card and columns that don't stretch into empty space.
- **Trust strip** near the CTA: product stays the same, failed generation = automatic refund, credits never expire, UPI, photos private.
- **Lean pricing on the landing page**: outcome-based line ("₹499 = 2 full listing kits or 7 quick photos"), pack cards, "See all options" -> `/pricing`. Custom top-up slider and FAQ move to `/pricing` only.
- **Sticky mobile CTA** after the hero scrolls out.
- **Layout bug fix**: card image boxes keep their declared aspect ratio (today a flex `min-height:auto` lets the step-1 portrait photo grow to 521px vs 391px).
- Funnel analytics: visitor -> photo chosen -> signed up -> first generation.

Out of scope: real seller testimonials and counters (post-launch), Seller Tools (separate change).

## Capabilities

### New Capabilities
- `landing-page`: structure, CTAs, category examples, trust messaging, pricing summary and layout rules of the public landing page.

### Modified Capabilities
<!-- none in main specs; builds on sample-photo-trial, landing-demo-accuracy and signup-photo-handoff from earlier changes -->

## Impact

- `apps/web/components/landing/*` (HomePage, hero/*, HowItWorks, BeforeAfterSlider, ExamplesGallery) - largely rewritten/merged
- `apps/web/components/pricing/*` reuse (PackCard), `/pricing` page keeps CustomTopup + PricingFaq
- `apps/web/providers/LanguageContext.tsx` (new en + hi copy)
- New optimised assets in `apps/web/public/` for sweatshirt and jhumka examples (owner-supplied results)
- Depends on: `landing-quick-fixes` (consistency baseline) and `photo-handoff-across-signup` (hero upload)
