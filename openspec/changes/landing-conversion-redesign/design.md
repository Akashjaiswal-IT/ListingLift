# Design

## Context

Current page order (`components/landing/HomePage.tsx`): AnimatedHero -> See the difference (BeforeAfterSlider, `lg:aspect-square` in `max-w-xl` = 576px) -> HowItWorks (3 cards, `aspect-[4/3]` image box inside a `flex flex-col` `li`) -> Your Listing Kit (3-column grid, `items-stretch`, 9:16 card 280x498) -> pricing (PackCard x4 + CustomTopup + PricingFaq) -> ExamplesGallery. Hero drop box is part of the animation only (no file input under `hero/`). Bilingual copy via `LanguageContext` (en/hi). Brand tokens in `globals.css` (terracotta). Owner-supplied example results exist for the sweatshirt (6 shots + 2 originals) and jhumkas (2 results + original).

Root cause of uneven cards: flex items default to `min-height: auto`, so the image's intrinsic height overrides `aspect-ratio`.

## Goals / Non-Goals

**Goals:** new section order, real hero upload, compact layout, category examples, lean pricing, same visual language/brand.
**Non-Goals:** rebranding or a new colour palette, testimonials/counters, changing `/pricing` beyond receiving the slider + FAQ it already has, A/B testing infrastructure.

## Decisions

1. **New order:**
   ```
   Hero (headline, money sub-line, real drop box, CTA, trust strip)
   See it + How it works (compact before/after | 3 steps, category chips)
   Your Listing Kit (one tabbed panel)
   Category gallery (full kits: sweatshirt, jhumkas, bags)
   Pricing summary (outcome line, pack cards, See all options)
   Final CTA band -> Footer      [+ sticky mobile CTA]
   ```
   Alternative: keep today's order and only shrink (option A) - rejected by owner in favour of merge & reorder.
2. **Aspect-ratio fix pattern:** image wrappers get `min-h-0` and the `<img>` is absolutely positioned (`absolute inset-0 object-cover`) so the wrapper's `aspect-*` always wins. Applied to every card image in the new sections.
3. **Before/after viewer:** reuse `BeforeAfterSlider` with a `max-h` / `aspect-[4/3]` cap (~420px desktop) and data-driven `before/after` props so category chips swap pairs.
4. **Category data in one typed module** (`components/landing/examples.ts`): per category the original(s), results, labels (en/hi) and alt text. Chips render only categories that have entries -> satisfies "no chip without real example".
5. **Hero upload** uses `startPhotoHandoff(file, "hero")` from `photo-handoff-across-signup`; the existing animation stays as the idle state behind the drop target.
6. **Listing Kit panel:** single bordered panel with tabs; left column card capped at ~360px tall (`max-h` + `object-contain`), columns use `items-start` so text columns size to content.
7. **Pricing summary** reuses `PackCard`; outcome line computed from `CATEGORY_KIT_CREDITS` / quick cost constants so it stays correct if prices change. Slider and FAQ removed from landing only.
8. **Sticky mobile CTA** via an IntersectionObserver on the hero CTA; hidden on `md+`, adds bottom padding so it never covers the footer.
9. **Assets:** owner photos resized to webp (~1200px long edge, results 1080px) with `width/height` set; checked for personal info before committing.

## Risks / Trade-offs

- [Big diff on the most visible page] → ship behind a quick visual review on desktop + Pixel-width before deploy; keep old components until the new page is verified, then delete.
- [Hindi copy length breaks compact layout] → test every section in `hi` at 360px width.
- [Missing electronics example] → chip hidden until available (spec'd), no placeholder imagery.
- [Example images bloat LCP] → hero keeps a light first paint; gallery images lazy-load.

## Migration Plan

Depends on `landing-quick-fixes` and `photo-handoff-across-signup` being merged first. Deploy via the normal web redeploy; rollback = redeploy previous web image.

## Open Questions

- Exact money-first sub-headline wording (en + hi) - owner to approve copy during implementation; does not change structure or tasks.
