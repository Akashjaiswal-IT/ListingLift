# Proposal

## Why

A pre-launch code review (2026-12-01) found that money paths are sound, but three small correctness/security gaps remain around re-edits and uploads, plus one flaky test file. One of them can silently lose an image a seller paid for, so they should be closed before public launch.

## What Changes

- Opening or polling a listing (and Undo) SHALL never overwrite images written meanwhile by a running re-edit. Today `listing.getById` refreshes signed URLs and then saves the whole `generatedImages` array from a copy read earlier; a re-edit that finishes in between is dropped. `generate.undoReEdit` has the same stale-save pattern.
- A re-edit SHALL only be accepted for the current (latest) version of an image. Today `generate.reEditImage` accepts a superseded version, which can leave two "latest" images in one slot.
- Upload storage keys SHALL be server-controlled and path-safe: only a whitelisted image extension is used, and any key containing `..` or other unsafe segments is rejected at confirm time. Today the extension comes straight from the client file name and ownership is a plain prefix check.
- The image-quality test file `packages/services/__tests__/listing-export.test.ts` SHALL not time out when the whole monorepo test suite runs in parallel (it passes 60/60 alone).

Not in scope (parked by the owner): removing dead code (`generate.regenerateText`, SSE route), WhatsApp webhook signature, and the account-deletion payment-records question.

## Capabilities

### New Capabilities
- `listing-reedit`: rules for re-editing a generated image and keeping a listing's image versions consistent.
- `photo-upload`: rules for issuing and accepting storage keys for seller photo uploads.

### Modified Capabilities
<!-- none: no main specs exist yet -->

## Impact

- `packages/trpc/server/routes/listing/route.ts` (getById URL refresh save)
- `packages/trpc/server/routes/generate/route.ts` (reEditImage, undoReEdit)
- `packages/services/charges.service.ts` (re-edit claim filter, if the latest-version check is enforced there too)
- `packages/trpc/server/routes/upload/route.ts` (getPresignedUrl, confirmUpload)
- `packages/services/__tests__/listing-export.test.ts` (timeouts)
- No API shape changes; no data migration; no seller-visible UI change except clearer errors.
