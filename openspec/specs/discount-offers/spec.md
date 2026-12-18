# discount-offers Specification

## Purpose

Lets the admin run a site-wide percentage-off sale without a code change, applies it safely to credit purchases, and shows its cost before saving.

## Requirements

### Requirement: Admin-only management
Only allow-listed admin accounts SHALL be able to view or change the sale. All other callers SHALL be refused.

#### Scenario: Non-admin tries to start a sale
- **WHEN** a signed-in non-admin calls the set-sale action
- **THEN** the request is refused and the sale is unchanged

### Requirement: Site-wide percentage sale
The admin SHALL be able to set one site-wide sale: a whole-number percentage from 1 to 95, an on/off switch, and optional start and end times. While it is on and within its window, it SHALL apply to every pack and custom top-up.

#### Scenario: Sale running
- **WHEN** a 20% sale is on with no window and a buyer orders `standard`
- **THEN** the order is charged ₹1,399 (₹1,749 less 20%, rounded down to a whole rupee)

#### Scenario: Sale applies to top-ups
- **WHEN** a 20% sale is on and a buyer orders a 120-credit top-up
- **THEN** the order is charged ₹1,728 (₹2,160 less 20%)

#### Scenario: Sale not started yet
- **WHEN** a sale's start time is in the future
- **THEN** orders are charged the normal price

#### Scenario: Sale ended
- **WHEN** a sale's end time has passed
- **THEN** orders are charged the normal price without the admin switching it off

#### Scenario: Sale switched off
- **WHEN** the admin switches the sale off
- **THEN** new orders are charged the normal price immediately

#### Scenario: Invalid percentage
- **WHEN** the admin enters 0, 96 or a fractional percentage
- **THEN** the save is refused with a message giving the allowed range

### Requirement: Buyers see the sale
While a sale applies, the pricing page, top-up slider and buy-credits dialog SHALL show the normal price struck through next to the sale price and the percentage off.

#### Scenario: Pricing page during a sale
- **WHEN** a visitor opens the pricing page during a 20% sale
- **THEN** each pack shows the old price struck through, the new price and "20% off"

#### Scenario: No sale
- **WHEN** no sale applies
- **THEN** prices are shown normally with no strike-through

### Requirement: Discounted amount rules
The discounted amount SHALL be the list price reduced by the percentage, rounded down to a whole rupee, and never below ₹1.

#### Scenario: Rounding
- **WHEN** 15% is applied to ₹299
- **THEN** the charge is ₹254

### Requirement: Price fixed when the order is created
The amount SHALL be fixed when the order is created. A sale starting or ending before the buyer completes payment SHALL NOT change what that order charges.

#### Scenario: Sale ends during checkout
- **WHEN** a buyer creates an order during a sale and the sale ends before they pay
- **THEN** they pay the sale price shown when they started and receive the pack's credits

### Requirement: Discount recorded on the payment and receipt
Each payment made during a sale SHALL record its list price, discount percentage and discount amount. The receipt SHALL show the list price, the discount and the amount paid.

#### Scenario: Receipt for a sale purchase
- **WHEN** a buyer downloads the receipt for a `standard` purchase made during a 20% sale
- **THEN** it shows `INR 1749.00`, "Sale discount (20%) -INR 350.00" and a total of `INR 1399.00` paid

#### Scenario: Receipt without a sale
- **WHEN** a buyer downloads a receipt for a purchase made with no sale
- **THEN** it shows only the amount paid, as today

### Requirement: Margin warning for the admin
When setting a sale percentage, the admin panel SHALL show each pack's discounted price, price per credit and worst-case margin, and SHALL warn when any pack would fall below ₹12 per credit. The admin SHALL still be able to save.

#### Scenario: Deep discount
- **WHEN** the admin enters 30% for a sale
- **THEN** the panel warns that `business_l` drops to about ₹10.64 per credit, below break-even, and the save button stays enabled

#### Scenario: Safe discount
- **WHEN** the admin enters 10% for a sale
- **THEN** the table shows the new prices and margins with no warning
