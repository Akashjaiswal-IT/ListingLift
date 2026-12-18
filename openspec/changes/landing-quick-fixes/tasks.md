# Tasks

## 1. Sample trial across sign-up

- [x] 1.1 Change the signed-out sample CTA in `HowItWorks.tsx` to `/signup?redirect_url=<encoded /app/generate?sample=1>`; verify by signing up a fresh test account (dev Clerk) and landing on the generator with the sample loaded
- [x] 1.2 Confirm signed-in behavior is unchanged; verify by clicking the CTA while signed in

## 2. Consistent demo content

- [x] 2.1 Align the teal backpack title and price across hero content and How it works (en + hi); verify visually on `/` in both languages
- [x] 2.2 Align the trolley discount between card and caption (en + hi); verify visually on all three kit tabs
- [x] 2.3 Remove the "2." prefix from the Listing Kit heading and reword the slider "after" label (en + hi); verify visually
- [x] 2.4 Add a display-only WhatsApp formatter for the caption demo and keep Copy returning raw markup; verify with a unit test for the formatter and by pasting the copied text into WhatsApp

## 2b. One discount percentage everywhere (added scope)

- [x] 2b.1 Add `wholeDiscountPercent` (round down, float-safe) in `pricing/price.ts` and use it in `normalizePricing` and the card's `discountPercent`; mirror it in `apps/web/lib/price-display.ts`; verify with tests that card and caption agree for real prices and that 29% stays 29%

## 3. Public navigation

- [x] 3.1 Show Dashboard / My Products / Credits only when signed in (`Navbar.tsx`, `MobileTabBar.tsx`); verify signed-out and signed-in headers on desktop and mobile widths

## 4. Integration check

- [x] 4.1 Run `pnpm --filter web lint check-types test` and a production build of web; confirm green
