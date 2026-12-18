# Spec Delta

## Purpose

Lets a first-time visitor try the full generation flow with a bundled sample product photo, without needing their own photo, and keeps that intent across sign-up.

## ADDED Requirements

### Requirement: Sample trial survives sign-up
A signed-out visitor who chooses to try the sample photo SHALL, after completing sign-up, land on the generator with the sample photo already selected.

#### Scenario: Signed-out visitor tries the sample
- **GIVEN** a visitor who is not signed in
- **WHEN** they tap "Try with a sample photo" and complete sign-up
- **THEN** they arrive on the generator with the sample photo loaded and a confirmation that it is ready to generate

#### Scenario: Signed-in visitor tries the sample
- **GIVEN** a signed-in seller
- **WHEN** they tap "Try with a sample photo"
- **THEN** they go straight to the generator with the sample photo loaded

#### Scenario: Visitor abandons sign-up
- **WHEN** a visitor taps the sample CTA but does not finish sign-up
- **THEN** no listing is created and no credits are touched
