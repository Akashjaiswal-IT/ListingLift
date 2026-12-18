# Tasks

## 1. Example assets and data

- [x] 1.1 Convert the owner's sweatshirt (2 originals + 6 results) and jhumka (1 original + 2 results) images to optimised webp in `apps/web/public/examples/`, after checking each for personal info; verify file sizes and that the owner signs off on the set
- [x] 1.2 Create `components/landing/examples.ts` with typed per-category entries (originals, results, en/hi labels, alt text); verify with a unit test that every entry has an original and at least one result and that empty categories are omitted

## 2. Hero

- [x] 2.1 Make the hero drop box a real file target (tap + drop) wired to `startPhotoHandoff(file, "hero")`; verified signed out end-to-end in a desktop browser at desktop and Pixel-7 widths (pick photo -> sign-up -> generator shows it); real Android device check by owner
- [x] 2.2 Add the single primary CTA, "3 free credits on sign-up · no card needed" line (the "2 minutes" claim was dropped: generation time is not guaranteed), money-first sub-headline and trust strip (en + hi); verify visually in both languages at 360px and 1280px

## 3. See it + How it works

- [x] 3.1 Build the merged section: capped before/after viewer (~420px) beside three compact steps, with category chips driven by `examples.ts`; verify chip switching and that hidden categories have no chip
- [x] 3.2 Apply the aspect-ratio fix pattern (`min-h-0` + absolute image) to all card images; verify at 1280px that step images share one height

## 4. Listing Kit and gallery

- [x] 4.1 Rebuild Your Listing Kit as one tabbed panel with a capped 9:16 card and content-height columns; verify the panel is compact at 1280px (measured: ~510px on all three tabs, was ~707px) and tabs/copy still work
- [x] 4.2 Replace ExamplesGallery with the category gallery showing the full sweatshirt kit and jhumkas next to their originals; verify layout at 360px and 1280px

## 5. Pricing summary and CTAs

- [x] 5.1 Landing pricing: outcome line computed from credit constants, PackCards, "See all options" link; remove CustomTopup and PricingFaq from landing only; verify `/pricing` still shows both and a unit test covers the outcome line maths
- [x] 5.2 Unify every landing CTA to the primary label/destination with "Try a sample photo" as sole secondary; verify by scanning the page and grepping landing components for leftover CTA labels
- [x] 5.3 Add the sticky mobile CTA (IntersectionObserver, hidden on md+, no footer overlap); verify on a Pixel-width viewport

## 6. Analytics and cleanup

- [x] 6.1 Track `landing_cta_clicked {position}`, `landing_category_selected {category}` plus the handoff events; verify the events fire through `trackEvent` (code-level; live PostHog check by owner)
- [x] 6.2 Delete superseded landing components/assets and unused strings; verify web lint, check-types, test and production build are green

## 7. Integration check

- [ ] 7.1 Measure page height at 1280px and 412px before/after and record both (done: desktop ~6,110px -> ~4,670px; phone ~10,720px -> ~8,400px en / ~7,960px hi); review the page with the owner in en and hi on desktop and phone before deploy (OWNER STEP - pending)
