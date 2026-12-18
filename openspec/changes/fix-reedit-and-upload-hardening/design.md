# Design

## Context

See proposal.md for why. Relevant current behavior:
- `listing.getById` loads a Mongoose document, re-signs expiring URLs in memory, calls `markModified` on `originalImages`, `generatedImages` and the three card fields, then `save()`. Mongoose writes the whole arrays with `$set`, and the re-edit worker appends with `updateOne({$push})`, which does not bump `__v`, so the stale save wins silently.
- `generate.undoReEdit` flips `isLatest`/`replacedBy` on the in-memory doc and calls `save()` with `markModified("generatedImages")` - same pattern.
- `generate.reEditImage` finds the target image but never checks `isLatest`; `chargeAndClaimReEdit` filters only on the image `_id`.
- `upload.getPresignedUrl` builds `uploads/<userId>/<ts>-<rand>.<ext>` with `ext` from `fileName.split(".").pop()`; `confirmUpload` checks `s3Key.startsWith("uploads/<userId>/")`.
- The listing-export tests use real `sharp` work under vitest's default 5s timeout; under turbo's parallel run they exceed it.

## Goals / Non-Goals

**Goals:** targeted, conditional database updates instead of whole-document saves on these paths; server-owned upload keys; a stable test run.

**Non-Goals:** reworking the re-edit worker, changing pricing or charging, changing any UI beyond error messages.

## Decisions

1. **URL refresh writes only the changed URL fields, per element.** Build a `$set` of positional paths (e.g. `generatedImages.$[img].url` with `arrayFilters` on `_id`, `originalImages.$[o].url`, `whatsappCard.url`) and run one `updateOne`. Return the in-memory refreshed doc to the client. Alternative considered: optimistic locking with `__v` - rejected because the worker's `$push` doesn't bump `__v`, so it wouldn't detect the race without also changing the worker.
2. **Undo is a conditional `updateOne`.** Filter on the listing `_id`, current image `_id` with `isLatest != false`, and previous image `replacedBy == current _id`; set both flags with `arrayFilters`. If `matchedCount === 0` return a CONFLICT ("refresh and try again"). Also refuse undo while `reEditStatus.status === "processing"` for that image.
3. **Latest-version check in both places.** Route check gives a friendly BAD_REQUEST before charging; the claim filter in `chargeAndClaimReEdit` adds `isLatest != false` via `$elemMatch` so a race between check and claim can't charge for a stale image.
4. **Upload extension whitelist and key validation as a small shared helper** (e.g. in the upload route module): `safeExtension(fileName)` and `isOwnUploadKey(key, userId)` using a strict regex `^uploads/<userId>/[A-Za-z0-9._-]+$` with no `..`. Alternative: derive extension from mime type only - rejected because HEIC/odd browsers send unreliable mime types; whitelist on the name with mime fallback is enough.
5. **Test timeout scoped to the slow file** via `describe(..., { timeout: 30_000 })` or a per-file `vi.setConfig`, not globally, so genuinely slow tests elsewhere still surface.

## Risks / Trade-offs

- [Positional `arrayFilters` paths are easy to get wrong] → unit tests that assert the exact update document, plus a test simulating a concurrent `$push` between read and write.
- [Stricter key regex could reject keys from old clients] → keys are always issued by our own `getPresignedUrl` in the same format, so only crafted keys fail; covered by a test using a real issued key.
- [Undo CONFLICT is a new error the UI must show] → reuse the existing toast error path; message is plain-language.

## Migration Plan

No data migration. Deploy with the normal flow (push, pull on server, redeploy api + web). Rollback = redeploy previous image.
