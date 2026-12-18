# Spec Delta

## Purpose

Keeps the discount percentage a seller shares identical on every surface Peshkar produces, and never larger than the real saving.

## ADDED Requirements

### Requirement: One discount percentage everywhere
The discount percentage shown on product cards, WhatsApp captions, the Excel export and the app UI SHALL be computed the same way: the whole-number percentage rounded down, so it never overstates the saving.

#### Scenario: Fractional discount
- **WHEN** a listing has MRP 2999 and selling price 1599 (46.68% off)
- **THEN** the card, the WhatsApp caption and the export all show 46%

#### Scenario: Exact whole discount
- **WHEN** a listing has MRP 100 and selling price 71 (exactly 29% off)
- **THEN** every surface shows 29%
