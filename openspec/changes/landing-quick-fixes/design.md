# Design

## Context

- Sign-up uses Clerk's `<SignUp fallbackRedirectUrl="/app/dashboard" />` (`app/signup/[[...rest]]/page.tsx:72`). Clerk honours a `redirect_url` query parameter over the fallback.
- The generator already preloads the bundled sample when opened with `?sample=1` (`app/app/generate/page.tsx:193`, `handleUseSample`).
- Signed-out sample CTA: `HowItWorks.tsx:55` `sampleHref = isSignedIn ? "/app/generate?sample=1" : "/signup"`.
- Demo strings live in `hero/hero-content.ts`, `HowItWorks.tsx`, `HomePage.tsx` (`KIT_DEMO`) and `LanguageContext.tsx` (en + hi).
- `Navbar.tsx` already reads `isSignedIn` (line 18) but renders the main nav links unconditionally.

## Goals / Non-Goals

**Goals:** fix intent loss and inconsistencies with minimal, low-risk edits.
**Non-Goals:** layout or height changes, new sections, new CTA wording - those belong to `landing-conversion-redesign`.

## Decisions

1. **Use Clerk's `redirect_url`** - link to `/signup?redirect_url=/app/generate?sample=1` (URL-encoded). No storage needed because the sample is a bundled asset. Alternative: localStorage flag read on dashboard - rejected as more moving parts.
2. **Fix the discount at the source** (owner decision during implementation): one round-down helper `wholeDiscountPercent` used by cards, captions, Excel and the web mirror; integer maths (`* 100` before dividing) avoids 29% -> 28.99%. The landing trolley demo then shows 46% on both card and caption with no image change. Same for the backpack: align How it works/hero copy to whichever matches the existing card image (`/card-previews/...` shows ₹899 "School"), changing text, not images.
3. **Render WhatsApp markup with a tiny formatter** (`*x*` -> bold, `~x~` -> strike) used only for display; `getKitCopyText` keeps returning raw markup.
4. **Gate nav links on `isSignedIn`** in `Navbar.tsx` and `MobileTabBar.tsx`; signed-out visitors keep Home and Pricing.

## Risks / Trade-offs

- [Clerk might drop `redirect_url` across email verification] → verify manually on a real sign-up; fallback is the dashboard, which is today's behavior (no regression).
- [Hindi strings drift from English] → every copy change is made in both languages in the same commit.
