# Spec Delta

## Purpose

Gives signed-in sellers a free, limited tool that writes a marketplace listing title, bullet points and keywords from a product name and a few features, as a taste of Peshkar's paid listing kit.

## ADDED Requirements

### Requirement: Writer requires sign-in
The listing copy writer SHALL only be available to signed-in sellers; signed-out visitors SHALL be asked to sign up to use it.

#### Scenario: Signed-out visitor opens the writer
- **WHEN** a signed-out visitor opens the writer
- **THEN** they are sent to sign-up and return to the writer afterwards

### Requirement: Free usage limits per account
Free writer generations SHALL cost no credits and SHALL be capped per account at 3 per day, 9 per week, 27 per month and 81 per year; a request is allowed only if it is within all four limits.

#### Scenario: Within all limits
- **WHEN** a seller submits their first request of the day and is under the weekly, monthly and yearly caps
- **THEN** they receive generated copy, their credit balance is unchanged, and the use counts once toward every limit

#### Scenario: Daily limit reached
- **GIVEN** a seller has used 3 free generations today
- **WHEN** they submit another request
- **THEN** it is refused with a message stating when they can use it again, and no AI call is made

#### Scenario: Weekly limit reached before daily
- **GIVEN** a seller has used 9 free generations this week but none today
- **WHEN** they submit a request
- **THEN** it is refused citing the weekly limit and when it resets, and no AI call is made

#### Scenario: Yearly limit reached
- **GIVEN** a seller has used 81 free generations this year
- **WHEN** they submit a request
- **THEN** it is refused citing the yearly limit, and the message points to the paid listing kit

#### Scenario: Refused or failed requests are not counted
- **WHEN** a request is refused by any limit, fails validation, or the AI call fails
- **THEN** none of the four counters increase

### Requirement: Seller can see remaining free uses
The writer SHALL show the seller how many free uses remain today and which limit will apply next.

#### Scenario: Remaining uses shown
- **WHEN** a seller with 1 use left today but 5 left this week opens the writer
- **THEN** the page shows "1 free use left today"

### Requirement: Generated listing copy
Given a product name (required) and up to 5 short features, the writer SHALL return a marketplace title, 3-5 bullet points and a keyword list, in the seller's chosen language (English or Hindi), without inventing facts not provided.

#### Scenario: Valid input
- **WHEN** a seller submits "Cotton kurti" with features "pure cotton, M-XXL, block print"
- **THEN** they get a title, bullet points and keywords that mention only those facts

#### Scenario: Invalid input
- **WHEN** the product name is empty or any field exceeds its length limit
- **THEN** the request is rejected with a validation message and it does not count against any limit

### Requirement: Path to paid product
Every writer result SHALL include a call to action to create studio photos for the same product.

#### Scenario: Result shown
- **WHEN** the generated copy is displayed
- **THEN** a "Make studio photos for this product" button leads to the generator
