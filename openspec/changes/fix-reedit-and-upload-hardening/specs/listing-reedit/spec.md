# Spec Delta

## Purpose

Defines how a seller re-edits a generated studio image and how a listing's image versions stay consistent while re-edits, undo and page loads happen at the same time.

## ADDED Requirements

### Requirement: Reading a listing never drops concurrent image writes
Loading or polling a listing SHALL NOT remove, reorder or revert generated images or version flags written by another process after the listing was read.

#### Scenario: Re-edit finishes while the listing page polls
- **GIVEN** a re-edit job is running for a listing whose stored links are due for refresh
- **WHEN** the seller's listing page loads the listing and the re-edit job saves its new image before the page's refresh is stored
- **THEN** the listing contains the new re-edited image marked as latest and the replaced image marked as not latest

#### Scenario: Link refresh still happens
- **WHEN** a listing with expiring signed links is loaded and nothing else writes to it
- **THEN** the returned and stored links are refreshed as before

### Requirement: Undo never overwrites concurrent writes
Undoing a re-edit SHALL change only the version flags of the two images involved and SHALL fail with a clear message if those images changed since the request was made.

#### Scenario: Normal undo
- **WHEN** the seller undoes the latest re-edit of an image
- **THEN** the previous version becomes latest and the undone version is kept hidden in history

#### Scenario: Undo races with another change
- **GIVEN** the image versions changed after the seller pressed Undo
- **WHEN** the undo is applied
- **THEN** no images are lost and the seller is told to refresh and try again

### Requirement: Only the current version of an image can be re-edited
A re-edit request SHALL be rejected without charging credits unless the target image is the current (latest) version.

#### Scenario: Re-edit of a replaced version
- **WHEN** the seller requests a re-edit of an image that has been replaced by a newer version
- **THEN** the request is rejected, no credit is deducted, and the message says to edit the current photo

#### Scenario: Re-edit of the current version
- **WHEN** the seller requests a re-edit of the latest version
- **THEN** the re-edit is charged and queued as today
