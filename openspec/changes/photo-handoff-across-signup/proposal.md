# Proposal

## Why

The visitors most ready to try Peshkar are the ones who already picked a photo, yet today a signed-out visitor can't hand us a photo at all: the hero "Drop a product photo" box is animation only, and anything chosen before sign-up is lost. Three planned entry points need the same thing - the landing hero upload, the photo checker's "Fix in 1 click", and any future signed-out tool - so it should be built once as a shared capability.

## What Changes

- A signed-out visitor SHALL be able to choose up to one product photo before having an account; it is kept only on their own device (never uploaded) until they sign in.
- After sign-up or sign-in, the generator SHALL open with that photo preselected, exactly as if the seller had picked it there.
- The pending photo SHALL expire (24 hours) and SHALL be cleared once it has been handed to the generator, so a shared device doesn't leak it to the next user.
- Entry points pass a small "where did this come from" tag (e.g. `hero`, `checker`) for analytics.
- No server or storage changes: nothing is uploaded until the seller is signed in and continues in the normal flow.

## Capabilities

### New Capabilities
- `signup-photo-handoff`: holding a visitor's chosen photo across sign-up and preloading it into the generator.

### Modified Capabilities
<!-- none -->

## Impact

- New client module in `apps/web/lib/` (pending-photo store) with tests
- `apps/web/app/app/generate/page.tsx` (read pending photo on mount, alongside the existing `?sample=1` / `?listing=` / `?category=` handling)
- Sign-up / login redirect target (`redirect_url` to `/app/generate?handoff=1`)
- PostHog events for the funnel (`handoff_photo_selected`, `handoff_photo_restored`)
- Consumed later by `landing-conversion-redesign` (hero upload) and `seller-tools` (checker "Fix in 1 click")
