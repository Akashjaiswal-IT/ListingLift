# Proposal

## Why

The live landing page (reviewed 2026-12-01, rated 7/10) has two kinds of cheap-to-fix problems: a signed-out visitor who taps "Try with a sample photo" loses that intent after sign-up, and several demo details contradict each other, which makes the page look careless. Both are under an hour of work and should not wait for the larger redesign.

## What Changes

- Signed-out "Try with a sample photo" SHALL return the new user to the generator with the sample loaded after sign-up (today it lands on the dashboard; `HowItWorks.tsx:55` links to plain `/signup`, and sign-up falls back to `/app/dashboard`).
- Demo content SHALL be internally consistent:
  - teal backpack name and price identical in the hero animation and How it works (today "College Backpack ₹999" vs "School Backpack ₹899");
  - trolley demo discount identical on card and caption (today 46% vs 47%);
  - "2. Your Listing Kit" heading loses the stray "2." numbering;
  - the WhatsApp caption demo renders WhatsApp formatting (bold, strike-through) instead of showing raw `*` and `~` in a monospace font;
  - awkward slider label "Upright Studio Lighting" replaced with plain wording.
- **Added during implementation (owner decision 2026-12-01):** the 46%/47% mismatch was a real product bug - cards rounded the discount down (`card/card-design.ts`) while captions/Excel rounded to nearest (`pricing/price.ts`) and the app UI mirror (`apps/web/lib/price-display.ts`) did the same. All surfaces now round DOWN via one helper, so the landing demo shows 46% on card and caption.
- Signed-out visitors SHALL see only public navigation (Home, Pricing, Login, primary CTA), not Dashboard / My Products / Credits.

## Capabilities

### New Capabilities
- `sample-photo-trial`: letting a visitor try the product with the bundled sample photo, including across sign-up.
- `landing-demo-accuracy`: demo content on the landing page is consistent and honestly represents real output.
- `discount-display`: one discount percentage (rounded down) on every surface - cards, captions, Excel, app UI.

### Modified Capabilities
<!-- none -->

## Impact

- `packages/services/pricing/price.ts`, `packages/services/card/card-design.ts`, `apps/web/lib/price-display.ts` and their tests (discount rounding)

- `apps/web/components/landing/HowItWorks.tsx`, `HomePage.tsx`, `hero/hero-content.ts`, `hero/HeroTiles.tsx`, `BeforeAfterSlider` labels
- `apps/web/providers/LanguageContext.tsx` (heading / labels, en + hi)
- `apps/web/components/layout/Navbar.tsx` (and `MobileTabBar.tsx` if it shows app links to signed-out users)
- `apps/web/app/signup/[[...rest]]/page.tsx` only if redirect handling needs a tweak
- Possibly regenerate `/images/demo-trolley-card.webp` if the card is the side that changes
