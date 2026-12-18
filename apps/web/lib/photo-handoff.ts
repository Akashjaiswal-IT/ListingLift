import { appLink } from "./auth-links";
import { trackEvent } from "./analytics";
import { looksLikeImage, normalizeImage } from "./normalize-image";
import { savePendingPhoto, type HandoffSource } from "./pending-photo";

/** Same limit as the generator's dropzone ("up to 10MB"). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** The generator page opened by a hand-off; it picks the pending photo up on load. */
export const HANDOFF_GENERATOR_PATH = "/app/generate?handoff=1";

export type HandoffResult = { ok: true; href: string; stored: boolean } | { ok: false; reason: "invalid" };

/** Same rule (and message) as the generator uses for photos it skips. */
export function handoffInvalidMessage(isHi: boolean): string {
  return isHi
    ? "कृपया एक फ़ोटो चुनें (JPG, PNG, WEBP, HEIC, AVIF…), अधिकतम 10MB।"
    : "Please choose a photo (JPG, PNG, WEBP, HEIC, AVIF…) up to 10MB.";
}

/**
 * Start "pick a photo, then sign up": checks the file like the generator does, converts it
 * (HEIC -> JPEG) once, keeps it on this device, and returns where to send the visitor - straight to
 * the generator when signed in, through sign-up otherwise. If the device can't store it, the
 * visitor still continues and the generator asks them to pick the photo again.
 */
export async function startPhotoHandoff(
  file: File,
  source: HandoffSource,
  isSignedIn: boolean | undefined
): Promise<HandoffResult> {
  if (!looksLikeImage(file) || file.size > MAX_UPLOAD_BYTES) return { ok: false, reason: "invalid" };

  let prepared = file;
  try {
    prepared = await normalizeImage(file);
  } catch {
    // normalizeImage already falls back to the original file; this is belt and braces.
  }

  let stored = true;
  try {
    await savePendingPhoto(prepared, source);
  } catch {
    stored = false;
  }

  trackEvent("handoff_photo_selected", { source, stored, signedIn: !!isSignedIn });
  return { ok: true, href: appLink(HANDOFF_GENERATOR_PATH, isSignedIn), stored };
}
