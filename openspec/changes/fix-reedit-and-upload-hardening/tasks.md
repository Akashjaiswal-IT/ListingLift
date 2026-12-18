# Tasks

## 1. Listing reads never drop concurrent writes

- [x] 1.1 Change `listing.getById` URL refresh to a single targeted `updateOne` of only the changed URL fields (no whole-array save); verify with a test that a simulated re-edit `$push` between read and refresh-write is still present afterwards
- [x] 1.2 Keep `listing.list` response-only refresh unchanged and confirm existing listing route tests still pass (`pnpm --filter @repo/trpc test`)

## 2. Safe undo and latest-only re-edit

- [x] 2.1 Rewrite `generate.undoReEdit` as a conditional `updateOne` with `arrayFilters`, returning CONFLICT when nothing matched or a re-edit of that image is processing; verify with tests for normal undo, stale undo and undo-while-processing
- [x] 2.2 Reject `generate.reEditImage` when the target image is not latest, before any charge; verify with a test that no credit is deducted and the message is user-friendly
- [x] 2.3 Add the `isLatest != false` condition to the `chargeAndClaimReEdit` claim filter; verify with a charges test that a stale target throws `ListingBusyError` and the transaction rolls back the deduction

## 3. Upload key hardening

- [x] 3.1 Add `safeExtension` and `isOwnUploadKey` helpers and use them in `upload.getPresignedUrl` and `upload.confirmUpload`; verify with tests for normal names, `kurti.JPG`, traversal names, `..` keys, backslashes and another user's prefix
- [x] 3.2 Verify end-to-end that a key issued by `getPresignedUrl` is accepted by `confirmUpload` (test using the real helper output)

## 4. Stable test run

- [x] 4.1 Raise the timeout for the `checkShotQuality` tests in `packages/services/__tests__/listing-export.test.ts` only; verify by running `pnpm turbo run test` twice with no timeout failures

## 5. Integration check

- [x] 5.1 Run `pnpm turbo run check-types lint test` and confirm all green; record results in the change summary
