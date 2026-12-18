# Tasks

## 1. New prices (Option A)

- [x] 1.1 Update `CREDIT_PACKS` in `packages/services/payment.service.ts`: add `mini` (5 credits, ₹109) first, set the new prices, recompute `amountPaise`, `perCreditRupees` and `savingsPercent`, and replace the "₹20/credit floor" comment with the 45%→25% worst-case margin rule; verify with an updated `__tests__/credit-packs.test.ts` table plus a new test that price per credit strictly decreases
- [x] 1.2 Change `getTopupPerCreditPaise` to 2100/1950/1800/1700/1600/1550 at <40/40/100/250/500/1000; verify `__tests__/topup.pricing.test.ts` with the new table, a 120-credit case (216000 paise), whole-rupee rounding up (45 credits → ₹878) and a test that each pack is no dearer than the same-size top-up
- [x] 1.3 Add `mini` to the `payments.createOrder` packId enum; verify with a trpc test that `mini` creates an order for 10900 paise and an unknown id is rejected
- [x] 1.4 Update the web copies to match: `lib/credit-packs.ts` (landing four), `lib/topup-pricing.ts`, the price-derived copy in `lib/pricing.ts`, and the `components/seo/StructuredData.tsx` offers; verify the web parity tests (`credit-packs.test.ts`, `topup-pricing.test.ts`, `pricing.test.ts`) pass with the new tables and grep finds no old prices (₹499/1,199/2,499/5,499/10,499/19,999) left in `apps/web` and `packages`
- [x] 1.5 Make sure the pricing page and the buy-credits dialog render the 7-pack list (including `mini`) on desktop and mobile widths; verify manually at 375px and 1280px in English and Hindi

## 2. Sale data and price resolver

- [x] 2.1 Add the `SaleOffer` singleton model and the optional `listAmountPaise` / `discountPercent` / `discountPaise` fields on `Payment`, exported from `@repo/database`; verify with `check-types` for database and services
- [x] 2.2 Add a shared discount-rounding helper (whole rupees rounded down, minimum ₹1) with the same copy in web; verify with parity tests on both sides (₹299 at 15% → ₹254, ₹1,749 at 20% → ₹1,399, ₹2,160 at 20% → ₹1,728)
- [x] 2.3 Implement `resolveOrderPrice` and the "sale in effect" check in a new `packages/services/discount.service.ts`; verify with unit tests for sale running, not started, ended, switched off, and applied to a top-up
- [x] 2.4 Make `createOrder` use `resolveOrderPrice` and store the discount fields on `Payment`; verify with tests that the Razorpay order amount equals `finalPaise` with and without a sale, and that the stored list price and discount are correct

## 3. Receipts

- [x] 3.1 Show the list price, the "Sale discount (X%)" line and the amount paid on the receipt PDF when a payment has a discount; verify with an `invoice.service` test for a discounted and an undiscounted payment, and that old payments render as before

## 4. Admin: sale

- [x] 4.1 Add admin procedures `getSale` / `setSale` (1–95 whole percent, on/off, optional start and end with end after start); verify with trpc tests for non-admin refusal and every validation error
- [x] 4.2 Add the shared margin helper (₹11 worst-case cost per credit, 2.36% fee, ₹12/credit warning threshold); verify with unit tests that 30% off flags `business_l` (~₹10.64/credit) and 10% does not
- [x] 4.3 Build the admin **Offers** tab: the sale form (percentage, on/off switch, start/end) and a live per-pack table of discounted price, price per credit and worst-case margin, with a warning that doesn't block saving; verify manually by switching a sale on and off and entering 30% to see the warning

## 5. Buyer-facing sale

- [x] 5.1 Extend `credits.getPacks` to return the active sale and per-pack sale prices, and update `PricingPage` and `InsufficientCreditsDialog` to the new shape with struck-through prices and "X% off"; verify with a trpc test for sale on/off and a manual check on `/pricing` in English and Hindi
- [x] 5.2 Apply the sale in `CustomTopup` using the shared rounding helper; verify with a web test that the slider total equals the server's charge for sampled quantities with a 20% sale
- [x] 5.3 Add a `discountPercent` property to the `checkout_completed` analytics event; verify it fires through `trackEvent`

## 6. Admin: job review and privacy

- [x] 6.1 Add `admin.getJobDetail` returning job facts plus freshly signed 1-hour links for originals, all generated versions (`isLatest`, `replacedBy`, shot type, fidelity status and issues) and cards, writing nothing back; verify with trpc tests for non-admin refusal, an expired stored URL being re-signed, and the listing document being unchanged
- [x] 6.2 Add signed thumbnails (first original, first current generated image) to `admin.getJobs` rows; verify with a trpc test, plus a placeholder when no generated image exists
- [x] 6.3 Build the job detail view from the Jobs tab: three image groups, "replaced" and "current" badges, quality status and issues, full-size view with download, and a "file missing" placeholder on image error; verify manually on a completed kit, a re-edited job, a failed job and a job with a deleted file
- [x] 6.4 Add the staff-access sentence to "Processing and Sharing" on `/privacy` in English and Hindi, set `LEGAL_POLICY_VERSION` to the release date, update the "Last updated" date in `LegalPage`, and make the checkout error for an outdated policy version ask the buyer to refresh; verify manually on `/privacy` in both languages and with a trpc test that `createOrder` records the new version

## 7. Integration check

- [x] 7.1 Run lint, check-types and tests for all packages serially (`--concurrency=1`) and the production builds for web, api and worker; verify all green
- [x] 7.2 Run the full local flow on the dev stack: buy `mini` with no sale and during a 20% sale (Razorpay test UPI `success@razorpay`); check the amounts charged and the receipts, switch the sale off and confirm normal prices return, and check the bought job is visible with images in admin; record the results in the change folder

Manual checks 1.5, 4.3, 5.1, 6.3 and 7.2 were done by the owner on the local stack on 2026-12-18.

## Workflow follow-up

- After the owner approves, commit and push (pull first, small focused commits). Before redeploying, take a mongodump backup.
- After deploy, make one live ₹109 purchase to confirm the real Razorpay amount, then archive the change.
