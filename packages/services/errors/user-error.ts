/**
 * What a seller is told when a generation fails. The raw error stays server-side (DB errorMessage
 * + PostHog); clients only ever receive one of these codes and show a friendly sentence for it.
 */
export const GENERATION_ERROR_CODES = ["busy", "photo_unreadable", "no_product_found", "generation_failed"] as const;
export type GenerationErrorCode = (typeof GENERATION_ERROR_CODES)[number];

function messageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  return typeof err === "string" ? err : "";
}

/** Maps a raw failure to a user-safe code. Unknown failures are "generation_failed". */
export function classifyGenerationError(err: unknown): GenerationErrorCode {
  const msg = messageOf(err).toLowerCase();
  const status = (err as { status?: number } | null)?.status;

  if (status === 429 || /\b429\b|rate.?limit|resource.?exhausted|quota|overloaded|capacity|too many requests|503|unavailable/.test(msg)) {
    return "busy";
  }
  if (
    /unsupported image format|input buffer contains unsupported|vips|heif|heic|corrupt|bad seek|premature end|failed to load any original image|no original images/.test(
      msg
    )
  ) {
    return "photo_unreadable";
  }
  if (/no product photos|no product found|no product to analy/.test(msg)) return "no_product_found";
  return "generation_failed";
}
