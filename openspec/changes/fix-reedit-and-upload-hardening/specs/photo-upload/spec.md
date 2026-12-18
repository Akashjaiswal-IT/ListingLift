# Spec Delta

## Purpose

Defines how upload locations for seller photos are issued and validated, so a seller can only ever attach photos stored under their own safe upload location.

## ADDED Requirements

### Requirement: Upload keys use a server-chosen safe extension
The system SHALL build every upload key itself and SHALL only use a known image extension (jpg, jpeg, png, webp, heic, heif, avif, gif, tiff); any other client file name SHALL fall back to a safe default extension.

#### Scenario: Normal file name
- **WHEN** a seller requests an upload for `kurti.JPG`
- **THEN** the issued key is under the seller's own upload folder and ends with a whitelisted image extension

#### Scenario: Malicious file name
- **WHEN** a client requests an upload for a file name such as `a./../../other/x`
- **THEN** the issued key contains no path separators or `..` beyond the seller's folder and ends with a whitelisted extension

### Requirement: Confirmed uploads must be path-safe and owned
Confirming an upload SHALL reject any key that is not directly inside the caller's own upload folder, including keys containing `..`, backslashes or empty path segments.

#### Scenario: Traversal key is rejected
- **WHEN** a client confirms an upload with key `uploads/<own-id>/../<other-id>/photo.jpg`
- **THEN** the request is rejected as forbidden and no listing is created or changed

#### Scenario: Own valid key is accepted
- **WHEN** a client confirms keys previously issued to that seller
- **THEN** the listing is created or updated as today
