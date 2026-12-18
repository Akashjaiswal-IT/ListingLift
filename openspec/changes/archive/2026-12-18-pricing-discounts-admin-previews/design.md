# Design

## Context

- The prices are defined once on the server (`CREDIT_PACKS` and `getTopupPerCreditPaise` in `packages/services/payment.service.ts`). The web app keeps two copies for instant rendering (`apps/web/lib/credit-packs.ts` for the landing page, `apps/web/lib/topup-pricing.ts` for the slider), and parity tests on both sides keep them equal. `apps/web/lib/pricing.ts` and `components/seo/StructuredData.tsx` also contain hard-coded prices or copy.
- `createOrder` already computes the amount on the server and stores it on the `Payment` row, and Razorpay charges that order amount. Capture (`payment-capture.service.ts`) runs in one Mongo transaction from both the verify call and the webhook, and is idempotent.
- The admin area is protected by an email allow-list in two places: the `/admin` layout and every `adminProcedure`. `admin.getJobs` returns `ListingObject` rows without images.
- Image URLs stored on listings are presigned R2 links that expire after 7 days. The seller-facing `listing.getById` re-signs them and writes them back with targeted `$set` updates.

## Goals / Non-Goals

**Goals:**
- One function decides the final price for any order (pack or top-up, with or without a sale), and `createOrder` uses it.
- The admin job view works for old jobs and never changes seller data.

**Non-Goals:**
- No coupon codes (deferred; see proposal).
- No changes to the generation pipeline, credit costs per generation, payment capture, refunds or referral rewards.
- No caching layer for the sale. Reading one small document per checkout and per pricing-page load is cheap.

## Decisions

1. **A single price resolver in services.** `createOrder` works out the list price (pack or top-up) as today, then `resolveOrderPrice({ credits, listPaise, now })` applies the sale in effect and returns `{ credits, listPaise, finalPaise, discount?: { percent, discountPaise } }`. Keeping pack lookup out of the resolver avoids a circular import between the payment and discount services. `createOrder` calls it, and `credits.getPacks` uses the same sale lookup, so the shown and charged prices can't diverge.

2. **Discount maths in whole rupees.** `finalPaise = max(100, floor(listPaise × (100 − pct) / 100 / 100) × 100)`, computed with integers.
   - Rounding down always favours the buyer and gives clean rupee amounts.
   - Percentages are integers from 1 to 95, so the result is never 0. Razorpay's minimum order is ₹1.
   - The helper lives in one module, with a web copy for the top-up slider and a parity test on both sides.

3. **Data model.** These are additive, so no migration is needed.
   - `SaleOffer`: a single document (fixed key) with `percent`, `enabled`, `startsAt?`, `endsAt?`, `updatedBy` and `updatedAt`. The rule is one sale at a time, so a singleton is simpler than a collection with an "only one active" rule. "In effect" means `enabled` and `startsAt <= now < endsAt` (missing bounds are open).
   - `Payment` gets optional `listAmountPaise`, `discountPercent` and `discountPaise`. `amountPaise` stays the amount actually charged, so the admin revenue stats and receipts that read it remain correct.

4. **The price is fixed at order creation.** The amount is stored on `Payment` and Razorpay charges that order amount, so a sale ending mid-checkout doesn't change what the buyer pays. This matches how pack prices already behave. Capture is untouched.

5. **How the sale is shown to buyers.** `credits.getPacks` returns `{ packs, sale: { percent, endsAt? } | null }`, with each pack carrying `salePriceRupees` when a sale applies.
   - The top-up slider gets the sale percent from the same response and applies the shared rounding helper.
   - The landing page keeps its static pack mirror and shows normal prices; the sale is shown on `/pricing` and in the buy-credits dialog, where checkout happens.
   - The response shape changes, so its two callers (`PricingPage`, `InsufficientCreditsDialog`) are updated in the same change.
   - The pricing page reads the sale on load. If a buyer's page is stale when the sale changes, `createOrder` still charges the current server price, and the Razorpay screen shows that exact amount before they pay.

6. **Admin margin warning, computed on the client.** It uses `PACKS × percent` and a fixed worst-case cost of ₹11 per credit plus 2.36% for Razorpay's fee. The ₹12-per-credit warning threshold and the cost constants live in one exported module, with the pack table taken from `getPacks`. The server doesn't enforce it, because the owner chose to warn rather than block.

7. **Admin job images.** `admin.getJobDetail({ listingObjectId })` loads the listing and returns freshly signed URLs for every `originalImages`, `generatedImages` (all versions, with `isLatest`, `replacedBy`, `variationType`, `fidelityStatus` and `fidelityIssues`) and card, signing each `s3Key` with a short expiry (1 hour). Nothing is written back.
   - `admin.getJobs` adds signed thumbnail URLs for the first original and the first current generated image per row. Signing is a local HMAC with no network call, so 20 rows is cheap.
   - Missing files are handled in the browser: an `<img onError>` shows the "file missing" placeholder. This avoids an R2 HEAD request per image.
   - *Alternative considered:* reusing `listing.getById`. Rejected because it is scoped to the owner and writes refreshed links back to the listing.

8. **The new pack id is `mini`.** It's added to the `createOrder` input enum and to `CREDIT_PACKS` first in the list. Existing ids keep their credits, so names on old receipts stay correct. The landing page's four-pack mirror stays as `trial`, `starter`, `standard` and `pro`, so the landing layout doesn't change.

9. **Privacy policy.** The staff-access sentence is added to the "Processing and Sharing" section in both languages. `LEGAL_POLICY_VERSION` is set to the release date and the shared "Last updated" line is changed to match. `createOrder` checks the submitted version against the current one and, if it is outdated, refuses with PRECONDITION_FAILED and a "please refresh" message instead of a raw validation error; purchases after release therefore record the new version.

## Risks / Trade-offs

- **[An admin sets a deep sale by mistake]** → The margin warning shows the impact before saving, and the sale can be switched off instantly.
- **[Price copies drift between server and web]** → The existing parity tests are updated to the new tables, and a new parity test covers the rounding helper.
- **[Lower prices reduce revenue per buyer]** → This is the owner's deliberate decision. Worst-case margins stay between 45% and 25% before GST.
- **[Admin viewing seller photos]** → Access is limited to the allow-listed admin emails, and the privacy policy discloses staff access for support, problem and misuse checks, and quality.
- **[The legal policy version changes]** → A browser tab opened before the deploy sends the old version and its checkout is refused until the page is refreshed. This is acceptable for a one-off update, and the error message asks the buyer to refresh.

## Migration Plan

1. Deploy as usual: take a mongodump backup, pull on the server, rebuild the api, worker and web images. The new collection and fields are created on first write.
2. After deploy, check `/pricing` shows the new prices, then make one live ₹109 `mini` purchase to confirm the Razorpay amount.
3. **Rollback:** redeploy the previous image. The new optional `Payment` fields and the `SaleOffer` collection are ignored by old code. Orders created at new prices are still credited correctly, because capture reads credits from the stored `Payment`.

## Open Questions

- Whether to announce the price drop to existing buyers (email or banner). This is a marketing decision and doesn't affect the build.
