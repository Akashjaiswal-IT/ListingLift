# admin-job-review Specification

## Purpose

Lets the admin open any generation job from the Jobs tab and see exactly what went in and what came out, to answer seller complaints and spot quality problems.

## Requirements

### Requirement: Admin-only job detail
Only allow-listed admin accounts SHALL be able to open a job's detail and its images. All other callers SHALL be refused.

#### Scenario: Non-admin requests a job's images
- **WHEN** a signed-in non-admin calls the job-detail action for any listing
- **THEN** the request is refused and no image links are returned

### Requirement: Thumbnails in the job list
Each row in the admin Jobs list SHALL show a small thumbnail of the first original photo and, when one exists, of the first current generated image.

#### Scenario: Completed job in the list
- **WHEN** the admin views the Jobs tab and a completed kit is listed
- **THEN** its row shows the original photo thumbnail and a generated image thumbnail

#### Scenario: Failed job in the list
- **WHEN** a job failed before producing images
- **THEN** its row shows the original photo thumbnail and an empty placeholder for the result

### Requirement: Full job detail view
Opening a job SHALL show its seller, type, category, status, credits charged, created time and any error message, plus three image groups: original uploaded photos, generated images, and social cards (WhatsApp, Instagram post, Instagram story) when present.

#### Scenario: Open a completed kit
- **WHEN** the admin opens a completed listing kit with 3 originals and 6 generated images
- **THEN** the view shows all 3 originals, all 6 generated images, and the cards that exist

### Requirement: Re-edit history visible
Generated images replaced by a re-edit SHALL also be shown, clearly marked as replaced, alongside the current versions. Each generated image SHALL show its shot type, quality-check status and any flagged issues.

#### Scenario: Image re-edited once
- **WHEN** the admin opens a job where one shot was re-edited
- **THEN** both the original shot (marked "replaced") and the new version (marked "current") are shown

### Requirement: Working image links
Image links in the admin view SHALL be freshly signed when the view opens, so that images from old jobs load, and SHALL NOT be saved back to the listing.

#### Scenario: Job from months ago
- **WHEN** the admin opens a job created 3 months ago whose stored links have expired
- **THEN** every image loads

#### Scenario: Viewing does not change the seller's listing
- **WHEN** the admin opens a job
- **THEN** the listing's stored data is unchanged

### Requirement: Full-size view and download
The admin SHALL be able to open any image at full size and download it.

#### Scenario: Inspect a generated image
- **WHEN** the admin clicks a generated image
- **THEN** it opens at full size with a download option

### Requirement: Missing files handled
If an image's file no longer exists in storage (for example, deleted with the seller's account), the view SHALL show a "file missing" placeholder instead of failing.

#### Scenario: Deleted file
- **WHEN** a job references an image file that has been deleted
- **THEN** that tile shows "file missing" and the rest of the view loads

### Requirement: Privacy policy discloses staff access
The privacy policy (English and Hindi) SHALL state that authorised Peshkar AI staff may view uploaded photos and generated results only to provide support, investigate problems or misuse, and check quality. Because this is a material change, the legal policy version and "Last updated" date SHALL be updated.

#### Scenario: Seller reads the privacy policy
- **WHEN** a visitor opens /privacy in English or Hindi
- **THEN** the staff-access sentence appears under "Processing and Sharing" and the page shows the new "Last updated" date

#### Scenario: Purchase records the new policy version
- **WHEN** a buyer completes a purchase after the change
- **THEN** the payment records the new legal policy version
