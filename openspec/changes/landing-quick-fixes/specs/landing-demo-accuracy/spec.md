# Spec Delta

## Purpose

Keeps the landing page's demo products, prices and captions consistent with each other and with what the product really produces, so the page reads as trustworthy.

## ADDED Requirements

### Requirement: One demo product has one name and price
Every landing section that shows the same demo product SHALL use the same product name, price, MRP and discount percentage.

#### Scenario: Teal backpack across sections
- **WHEN** the hero animation and How it works both show the teal backpack
- **THEN** both show the identical title and price

#### Scenario: Trolley card and caption
- **WHEN** the Listing Kit shows the trolley card next to its caption
- **THEN** the discount percentage on the card equals the one in the caption

### Requirement: Demo captions render like the real channel
WhatsApp caption demos SHALL render WhatsApp formatting (bold, strike-through) as formatted text, while the Copy button still copies the raw WhatsApp markup.

#### Scenario: Viewing the caption demo
- **WHEN** a visitor views the WhatsApp caption demo
- **THEN** the price appears bold and the MRP struck through, with no visible `*` or `~` characters

#### Scenario: Copying the caption
- **WHEN** the visitor taps Copy
- **THEN** the clipboard holds the WhatsApp-ready text including `*` and `~` markup

### Requirement: Signed-out navigation shows only public destinations
Signed-out visitors SHALL see only public navigation items and the primary sign-up CTA; app-only destinations SHALL appear only when signed in.

#### Scenario: Signed-out header
- **WHEN** a signed-out visitor views any public page
- **THEN** the header shows Home, Pricing, Login and the primary CTA, and not Dashboard, My Products or Credits

#### Scenario: Signed-in header
- **WHEN** a signed-in seller views the site
- **THEN** the app navigation items are shown as today
