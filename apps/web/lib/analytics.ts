import posthog from "posthog-js";

export type AnalyticsEvent =
  | "photos_uploaded"
  | "listing_generation_started"
  | "listing_generation_completed"
  | "listing_generation_failed"
  | "listing_downloaded"
  | "listing_copied"
  | "listing_text_regenerated"
  | "checkout_opened"
  | "checkout_completed"
  | "checkout_failed"
  | "handoff_photo_selected"
  | "handoff_photo_restored"
  | "landing_cta_clicked"
  | "landing_category_selected"
  | "tool_checker_run"
  | "tool_checker_download"
  | "tool_fix_clicked"
  | "tool_writer_generated"
  | "tool_writer_limit_hit";

/**
 * Type-safe analytics tracking helper for PostHog.
 * Safely executes in client-side code and does nothing if PostHog isn't initialized or placeholder keys are used.
 */
export function trackEvent(
  event: AnalyticsEvent | (string & {}),
  properties?: Record<string, unknown>
) {
  if (typeof window !== "undefined" && posthog && posthog.__loaded) {
    posthog.capture(event, properties);
  }
}

/**
 * Report a caught error to PostHog's error tracking.
 *
 * PostHog is initialised with `capture_exceptions: true`, so UNHANDLED errors
 * are already captured automatically. Use this for errors you CATCH (and
 * therefore swallow) but still want visibility into — e.g. a failed upload the
 * user retried, or a non-fatal fallback path. `context` is attached as extra
 * properties so you can see what the user was doing when it happened.
 */
export function captureError(error: unknown, context?: Record<string, unknown>) {
  if (typeof window === "undefined" || !posthog || !posthog.__loaded) return;
  const err = error instanceof Error ? error : new Error(String(error));
  posthog.captureException(err, errorProperties(context));
}

/**
 * Exception properties. The person (Clerk id + email) comes from posthog.identify in
 * PostHogProvider, so it is not repeated here. A listing id passed as `listingId`, `listingObjectId`
 * or `id` is always sent as `listingId`, so web and server (worker) exceptions filter the same way.
 */
export function errorProperties(context?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!context) return undefined;
  const listingId = context.listingId ?? context.listingObjectId;
  return listingId === undefined || listingId === null ? context : { ...context, listingId: String(listingId) };
}

/**
 * The text to show a seller for a caught error. Only messages WE wrote on the server are shown:
 * a tRPC error with a deliberate code (BAD_REQUEST, NOT_FOUND, TOO_MANY_REQUESTS,
 * PRECONDITION_FAILED, CONFLICT, ...) or a DownloadError. Everything else (500s, network failures,
 * zod issue dumps, raw exception text) shows `fallback` and is reported to PostHog with `context`.
 */
export function userErrorMessage(error: unknown, fallback: string, context?: Record<string, unknown>): string {
  const e = error as { message?: unknown; name?: unknown; data?: { code?: unknown } | null } | null;
  const message = typeof e?.message === "string" ? e.message.trim() : "";
  const code = e?.data?.code;
  const deliberate =
    (typeof code === "string" && code !== "INTERNAL_SERVER_ERROR") || e?.name === "DownloadError";
  // Zod input errors arrive as a JSON dump of issues: never show those.
  const looksRaw = !message || message.startsWith("[") || message.startsWith("{");
  if (deliberate && !looksRaw) return message;
  captureError(error, context);
  return fallback;
}
