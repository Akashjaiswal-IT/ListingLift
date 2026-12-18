# Spec Delta

## Purpose

Gives any seller, without an account, a free check of a product photo against Amazon, Flipkart and Meesho image rules, a spec-compliant resized copy, and a one-click path into the paid fix.

## ADDED Requirements

### Requirement: Checker works without sign-in and without uploading
The photo checker SHALL be usable by signed-out visitors and SHALL analyse the photo on the visitor's device without sending it to a server.

#### Scenario: Signed-out visitor checks a photo
- **WHEN** a signed-out visitor selects a photo on a checker page
- **THEN** results appear without sign-in and no network upload of the photo occurs

### Requirement: Marketplace rule checklist
For the selected marketplace, the checker SHALL report pass or fail with a plain-language reason for: background whiteness, minimum dimensions, product fill of the frame, aspect ratio, file size and sharpness.

#### Scenario: Photo on a bedsheet
- **WHEN** a seller checks a phone photo of a product on a patterned bedsheet for Amazon
- **THEN** the background check fails with a reason and the other checks show their own pass/fail

#### Scenario: Compliant studio photo
- **WHEN** a seller checks a 2000x2000 pure-white-background photo with the product filling most of the frame
- **THEN** all checks pass

#### Scenario: Unreadable file
- **WHEN** the selected file is not a decodable image
- **THEN** the checker shows an error and no results

### Requirement: Free compliant download
The checker SHALL offer a free download of the photo resized and padded with white to the selected marketplace's recommended size and aspect ratio.

#### Scenario: Download resized copy
- **WHEN** the seller taps "Download resized"
- **THEN** they receive a JPEG at the marketplace's recommended dimensions with the full product visible

### Requirement: Fix in one click
When any check fails, the checker SHALL offer "Fix in 1 click", which continues into the generator with the same photo, through sign-up if signed out.

#### Scenario: Signed-out fix
- **WHEN** a signed-out visitor taps "Fix in 1 click"
- **THEN** they go through sign-up and land in the generator with that photo selected

### Requirement: Indexable marketplace pages
Each marketplace checker page SHALL be publicly crawlable with its own title and description and SHALL be listed in the sitemap.

#### Scenario: Search engine crawl
- **WHEN** a crawler fetches the sitemap
- **THEN** it lists each marketplace checker page, each with a unique title
