# credit-pricing Specification

## Purpose

Defines the credit packs and custom top-up rates a buyer in India can purchase, and how the server decides the exact rupee amount charged for an order.

## Requirements

### Requirement: Credit pack price list
The server SHALL offer exactly these packs, in rupees: `mini` 5 credits ₹109, `trial` 15 credits ₹299, `starter` 40 credits ₹749, `standard` 100 credits ₹1,749, `pro` 250 credits ₹4,199, `business_s` 500 credits ₹7,899, `business_l` 1000 credits ₹15,199. Existing pack ids SHALL keep their meaning.

#### Scenario: Buyer orders the 100-credit pack
- **WHEN** a signed-in buyer creates an order for `standard` with no discount active
- **THEN** the order is for 100 credits and 174900 paise

#### Scenario: Buyer orders the new Starter pack
- **WHEN** a signed-in buyer creates an order for `mini`
- **THEN** the order is for 5 credits and 10900 paise

#### Scenario: Unknown pack
- **WHEN** an order is requested for a pack id not in the list
- **THEN** the request is rejected and no Razorpay order is created

### Requirement: Larger packs cost less per credit
Each pack's price per credit SHALL be strictly lower than that of every smaller pack.

#### Scenario: Ladder check
- **WHEN** the pack list is sorted by credits
- **THEN** price per credit strictly decreases from `mini` to `business_l`

### Requirement: Custom top-up rates
A custom top-up of 15 to 2,000 credits SHALL be charged per credit at ₹21 below 40 credits, ₹19.50 from 40, ₹18 from 100, ₹17 from 250, ₹16 from 500 and ₹15.50 from 1,000. The total SHALL be rounded up to a whole rupee.

#### Scenario: Half-rupee total
- **WHEN** a buyer requests a custom top-up of 45 credits (45 × ₹19.50 = ₹877.50)
- **THEN** the order is for 87800 paise

#### Scenario: Top-up of 120 credits
- **WHEN** a buyer requests a custom top-up of 120 credits with no discount active
- **THEN** the order is for 120 credits and 216000 paise

#### Scenario: Top-up below the minimum
- **WHEN** a buyer requests a custom top-up of 10 credits
- **THEN** the request is rejected with a message stating the allowed range

### Requirement: A pack is never worse than the same-size top-up
For every pack, a custom top-up of the same number of credits (where allowed) SHALL cost at least as much as the pack.

#### Scenario: 100 credits two ways
- **WHEN** the 100-credit top-up price is compared with the `standard` pack
- **THEN** the top-up (₹1,800) costs more than the pack (₹1,749)

### Requirement: Server decides the charged amount
The amount charged SHALL be computed on the server from the pack or quantity and the applicable discount, and SHALL never be taken from the client.

#### Scenario: Tampered client amount
- **WHEN** a client sends a lower amount alongside a valid pack id
- **THEN** the order amount is the server-computed amount

### Requirement: Shown prices match charged prices
Every price shown to buyers (pricing page, landing page, top-up slider, buy-credits dialog) SHALL equal the amount the server would charge for the same pack, quantity and any sale in effect.

#### Scenario: Landing and server agree
- **WHEN** the landing page shows the 40-credit pack
- **THEN** its price equals the server's `starter` price

#### Scenario: Top-up slider agrees with the server
- **WHEN** the slider shows a price for any quantity from 15 to 1,000
- **THEN** it equals the server's top-up charge for that quantity

### Requirement: Past purchases unaffected
Changing prices SHALL NOT alter existing payments, receipts or credit balances.

#### Scenario: Old receipt after the price change
- **WHEN** a buyer downloads a receipt for a ₹2,499 payment made before the change
- **THEN** the receipt still shows ₹2,499 and 100 credits
