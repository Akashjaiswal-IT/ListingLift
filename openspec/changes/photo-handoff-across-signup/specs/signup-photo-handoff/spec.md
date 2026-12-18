# Spec Delta

## Purpose

Lets a signed-out visitor pick a product photo first and sign up second, and then continue in the generator with that same photo, without the photo ever leaving their device before they have an account.

## ADDED Requirements

### Requirement: Visitor photo is kept on the device until sign-in
A photo chosen by a signed-out visitor SHALL be stored only on that visitor's device and SHALL NOT be sent to any server before the visitor is signed in.

#### Scenario: Visitor picks a photo
- **WHEN** a signed-out visitor chooses a photo from a handoff entry point
- **THEN** the photo is kept on the device and the visitor is taken to sign-up with no network upload of the photo

#### Scenario: Unsupported or oversized file
- **WHEN** the visitor chooses a non-image file or a file over the normal upload size limit
- **THEN** they see the same error the generator would show and nothing is stored

### Requirement: Generator restores the pending photo after sign-in
After sign-up or sign-in, the generator SHALL open with the pending photo preselected and behave exactly as if the seller had chosen it there.

#### Scenario: Sign-up then restore
- **GIVEN** a pending photo saved from the landing hero
- **WHEN** the visitor completes sign-up
- **THEN** the generator opens with that photo selected and a short confirmation, and no credits are charged until they press Generate

#### Scenario: Already signed in
- **WHEN** a signed-in seller uses a handoff entry point
- **THEN** they go directly to the generator with the photo preselected

### Requirement: Pending photo is cleared and expires
A pending photo SHALL be removed once restored into the generator and SHALL be ignored and removed if older than 24 hours.

#### Scenario: Restored once
- **WHEN** the photo has been restored into the generator
- **THEN** reopening the generator later does not restore it again

#### Scenario: Stale photo
- **GIVEN** a pending photo saved more than 24 hours ago
- **WHEN** the generator opens
- **THEN** the photo is discarded and the generator starts empty

### Requirement: Storage unavailable degrades gracefully
If on-device storage is unavailable, the visitor SHALL still reach sign-up and then the generator, which SHALL open empty with a hint to pick the photo again.

#### Scenario: Private browsing blocks storage
- **WHEN** storing the pending photo fails
- **THEN** sign-up still proceeds and the generator shows "please choose your photo again"
