# Spec Delta

## Purpose

Defines what the public landing page must show and how it must behave so that Indian sellers of any category understand the product quickly and can start with their own photo in one step.

## ADDED Requirements

### Requirement: Hero accepts a real photo
The hero upload box SHALL accept a product photo by tap or drop and SHALL continue the visitor into the generator with that photo, via sign-up when signed out.

#### Scenario: Signed-out visitor drops a photo
- **WHEN** a signed-out visitor drops a photo on the hero box
- **THEN** they are taken to sign-up and, after it, to the generator with that photo selected

#### Scenario: Signed-in seller drops a photo
- **WHEN** a signed-in seller drops a photo on the hero box
- **THEN** they go straight to the generator with that photo selected

### Requirement: Single primary call to action
The page SHALL use one primary CTA label and destination throughout, with "Try a sample photo" as the only secondary CTA, and SHALL state "3 free credits, no card needed" next to the primary CTA.

#### Scenario: Scanning the page
- **WHEN** a visitor scrolls the whole landing page
- **THEN** every primary button has the same label and destination, and no other competing CTA labels appear

### Requirement: Category examples from real output
The page SHALL let visitors switch examples by category and SHALL only show results actually produced by the product, each paired with its original phone photo.

#### Scenario: Clothing chip
- **WHEN** a visitor selects Clothing
- **THEN** they see the sweatshirt's original bed photos and its full generated kit

#### Scenario: Jewellery chip
- **WHEN** a visitor selects Jewellery
- **THEN** they see the jhumka phone photo next to its white-background and model results

#### Scenario: Category without a real example
- **WHEN** no real example exists for a category
- **THEN** that chip is not shown

### Requirement: Trust messaging near the CTA
The page SHALL state, near the primary CTA, that the product is kept unchanged, failed generations are refunded automatically, credits never expire, and UPI is accepted.

#### Scenario: Trust strip visible
- **WHEN** a visitor views the hero or the How it works section
- **THEN** the trust points are visible without opening any dialog

### Requirement: Outcome-based pricing summary
The landing page SHALL summarise pricing as outcomes (what a pack makes) with a link to the full pricing page, and SHALL NOT include the custom top-up slider or the pricing FAQ.

#### Scenario: Pricing section on landing
- **WHEN** a visitor reaches pricing on the landing page
- **THEN** they see pack cards with an outcome line and a "See all options" link to /pricing, and no slider or FAQ

### Requirement: Compact, even section layout
Image cards in the same row SHALL have equal heights matching their declared aspect ratio, the before/after viewer SHALL not exceed about 420px tall on desktop, and the Listing Kit panel SHALL not stretch columns into empty space.

#### Scenario: How it works cards
- **WHEN** How it works renders with portrait and square source photos
- **THEN** all step images have the same height

#### Scenario: Desktop section heights
- **WHEN** the page renders at 1280px width
- **THEN** the combined height of the before/after, steps and Listing Kit content is substantially less than today's ~2,000px

### Requirement: Sticky mobile CTA
On phone-width screens, a primary CTA bar SHALL stay visible at the bottom once the hero CTA has scrolled out of view, and SHALL not cover page content or the footer.

#### Scenario: Scrolling on a phone
- **WHEN** a visitor on a phone scrolls past the hero
- **THEN** a bottom CTA bar appears and taps lead to the same destination as the primary CTA
