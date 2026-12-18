# Tasks

## 1. Pending-photo store

- [x] 1.1 Create `apps/web/lib/pending-photo.ts` (IndexedDB wrapper: save with source + savedAt, take = read-and-delete, clear, 24h expiry); verify with unit tests using `fake-indexeddb` covering save/take/expiry/take-twice/storage-failure
- [x] 1.2 Normalise the image (reuse `lib/normalize-image.ts`) before saving and reject non-images/oversized files with the generator's existing messages; verify with unit tests

## 2. Generator restore

- [x] 2.1 In `app/app/generate/page.tsx` mount effect, handle `?handoff=1` by taking the pending photo and selecting it via the same path as the sample loader; verify manually that the photo appears selected and nothing is uploaded until Generate
- [x] 2.2 Show a short confirmation on restore and a "please choose your photo again" hint when `handoff=1` finds nothing (en + hi); verify both states manually

## 3. Entry helper and analytics

- [x] 3.1 Add a small helper `startPhotoHandoff(file, source)` that saves the photo then routes to the generator (signed in) or `/signup?redirect_url=...handoff=1` (signed out); verify with a unit test of the URL it builds
- [x] 3.2 Fire `handoff_photo_selected` and `handoff_photo_restored` through `lib/analytics.ts`; verify events appear in PostHog dev / debug output

## 4. Integration check

- [x] 4.1 Run the full path in a desktop browser (pending photo seeded in the page instead of a code trigger, so nothing to remove): generator restores it once, deletes it, uploads nothing, and shows the "choose again" hint when empty; sign-up redirect verified with a real dev sign-up; then run web lint/check-types/test. (Android device check: owner, during the landing redesign review)
