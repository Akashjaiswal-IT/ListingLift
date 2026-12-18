# Design

## Context

- Every API route needs Clerk auth, and uploads go to R2 through presigned URLs issued only to signed-in users (`upload.getPresignedUrl` is a `protectedProcedure`).
- The generator already accepts a programmatically built `File` and treats it like a picked file: `handleUseSample` builds a `File`, then `setSelectedType`, `setCategory`, `setSelectedFiles` (`app/app/generate/page.tsx:286`). The mount effect already dispatches on `?listing`, `?sample=1`, `?category`.
- Clerk sign-up/sign-in honour `redirect_url`.
- The web app normalises images client-side (`lib/normalize-image.ts`, HEIC conversion) before upload.

## Goals / Non-Goals

**Goals:** a tiny, reusable client-side store plus a restore hook in the generator; zero server changes; works on mobile browsers.

**Non-Goals:** multi-photo handoff (one photo is enough for the hero and checker), handing off category or form fields, server-side anonymous uploads.

## Decisions

1. **IndexedDB, not sessionStorage/localStorage.** Phone photos are several MB; Web Storage is ~5 MB and string-only. IndexedDB stores the `Blob` directly. A small wrapper (`lib/pending-photo.ts`: `savePendingPhoto(file, source)`, `takePendingPhoto()` which reads-and-deletes, `clearPendingPhoto()`) with `savedAt` for the 24h expiry. Alternative: anonymous R2 upload with a claim token - rejected: needs a public upload endpoint (abuse, storage cost, privacy) for no user benefit.
2. **Normalise before saving.** Run the existing normalise step (HEIC -> JPEG, downscale) before storing, so restore is instant and storage is small.
3. **Restore via `?handoff=1`.** Entry points redirect to `/signup?redirect_url=/app/generate?handoff=1` (or straight to the generator when signed in). The generator's mount effect calls `takePendingPhoto()` when `handoff=1`, then reuses the same selection path as the sample. Default type `listing_product`, category `general`; the seller can change both before generating.
4. **Take = read + delete** in one transaction so a restore happens at most once, satisfying the shared-device requirement.
5. **Analytics** through the existing `lib/analytics.ts` helper: `handoff_photo_selected {source}` and `handoff_photo_restored {source, ageSeconds}`.

## Risks / Trade-offs

- [Clerk email verification opens a new tab or device] → same device/browser keeps IndexedDB; a different device simply opens an empty generator with the hint (spec'd graceful path).
- [Safari private mode / storage quota errors] → wrapped in try/catch; falls back to the "choose again" hint.
- [Large photos slow the landing page] → normalisation runs only after the visitor picks a file, not on page load.

## Migration Plan

Ships dark: nothing calls `savePendingPhoto` until `landing-conversion-redesign` or `seller-tools` adds an entry point. Can be tested via a dev-only button or a unit/integration test.
