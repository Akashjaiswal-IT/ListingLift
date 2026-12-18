# Proposal

## Why

Current AI costs (Gemini Nano Banana 2.1 at $0.0336 per 1K image) are about half of what the ₹20/credit floor was set against, so prices can drop while keeping a worst-case margin of 45% on the smallest pack falling to 25% on the largest ("Option A"). The owner also has no way to run a sale without a code change and redeploy, and cannot see what a generation job actually produced when a seller complains.

## What Changes

- **New prices (Option A), India only.** All packs and the custom top-up get cheaper, and a new 5-credit Starter pack is added:

  | Pack id | Credits | Today | New |
  |---|---|---|---|
  | `mini` (new) | 5 | – | ₹109 |
  | `trial` | 15 | ₹499 | ₹299 |
  | `starter` | 40 | ₹1,199 | ₹749 |
  | `standard` | 100 | ₹2,499 | ₹1,749 |
  | `pro` | 250 | ₹5,499 | ₹4,199 |
  | `business_s` | 500 | ₹10,499 | ₹7,899 |
  | `business_l` | 1000 | ₹19,999 | ₹15,199 |

  The custom top-up per-credit tiers change to ₹21 / ₹19.50 / ₹18 / ₹17 / ₹16 / ₹15.50 (at <40 / 40 / 100 / 250 / 500 / 1000 credits), each just above the matching pack. Existing pack ids are kept, so old Payment records and receipts are unaffected. Credits already bought keep their value; no refunds or top-ups for past buyers.
- **Site-wide sale (admin discount).** An admin can switch on one percentage sale for all packs and top-ups, optionally with start and end times. Buyers see the struck-through old price and the sale price.
- **Margin warning, not a block.** When an admin sets a sale percentage, the admin panel shows the resulting worst-case margin per pack and warns when any pack drops below break-even (about ₹12/credit). The admin can still save it.
- **Discount record on every payment.** Each payment stores the list price and the sale discount applied, and the receipt PDF shows the discount line.
- **Privacy policy.** Add a line, in English and Hindi, saying authorised staff may view uploaded photos and generated results to give support, investigate problems or misuse, and check quality. Update the legal policy version and the "Last updated" date.
- **Admin job preview.** The admin Jobs tab can open any listing job and see the original uploaded photo(s), every generated image (including replaced re-edit versions, marked as such) and the social cards, with fresh viewing links.
- **Out of scope:**
  - **Coupon codes.** Deferred; for one-off goodwill, the admin already has "adjust credits" and "grant credits by email".
  - Purchasing-power-parity and foreign-currency pricing, since international payments are not enabled.
  - GST-exclusive pricing.
  - Discounts limited to specific packs or users.

## Capabilities

### New Capabilities
- `credit-pricing`: the pack list, prices, top-up rates, and how the charged amount is worked out (including any sale) when an order is created.
- `discount-offers`: the admin-managed site-wide percentage sale, how it applies at checkout and is shown to buyers, and the margin warning.
- `admin-job-review`: what the admin sees for a generation job, including original, generated and card images.

### Modified Capabilities
- None. `openspec/specs/` has no existing capabilities yet.

## Impact

- **Server:** `packages/services/payment.service.ts` (packs, top-up rates, sale applied in `createOrder`), `invoice.service.ts` (discount line), new `discount.service.ts`.
- **Database:** new `SaleOffer` model and new optional discount fields on `Payment`. These are additive, so no migration is needed.
- **Legal:** the privacy page (`apps/web/app/privacy/page.tsx`), `LEGAL_POLICY_VERSION` (`packages/trpc/legal.ts`) and the "Last updated" date (`components/legal/LegalPage.tsx`).
- **tRPC:** `payments.createOrder` accepts the `mini` pack; `credits.getPacks` returns the active sale; new admin procedures for the sale and job detail.
- **Web:** the pricing page, custom top-up and insufficient-credits dialog (sale display); the landing pack mirror (`lib/credit-packs.ts`), the top-up mirror (`lib/topup-pricing.ts`), `lib/pricing.ts` copy and SEO structured data; the admin dashboard gets an Offers tab and a job detail view.
- **Tests:** the pack and top-up parity tests on both sides get the new tables; new tests for the sale and rounding.
- **Release:** no new environment variables or Razorpay settings. Because prices go live for real buyers on deploy, the release should be announced or timed deliberately.
