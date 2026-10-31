import { classifyGenerationError, type GenerationErrorCode } from "./errors/user-error";

export interface ServerExceptionContext {
  /** PostHog person id. Use the Clerk user id so it joins the web `posthog.identify(user.id)` person. */
  distinctId?: string;
  email?: string;
  listingId?: string;
  stage?: string;
  errorCode?: GenerationErrorCode;
  [key: string]: unknown;
}

/**
 * Server-side error capture to PostHog.
 *
 * The browser uses posthog-js (capture_exceptions), but the API and worker run
 * in Node. Rather than add the posthog-node SDK, we reuse the same fire-and-
 * forget HTTP pattern as ai-observability.ts: POST an `$exception` event to
 * PostHog's capture endpoint. Fully non-blocking and fail-safe — observability
 * must never crash or slow down the thing it's observing.
 */
export function captureServerException(error: unknown, context?: ServerExceptionContext): void {
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY || process.env.POSTHOG_API_KEY;
  if (!apiKey || apiKey.includes("placeholder") || apiKey.includes("YOUR_POSTHOG_KEY")) {
    return;
  }

  const host =
    process.env.NEXT_PUBLIC_POSTHOG_HOST ||
    process.env.POSTHOG_HOST ||
    "https://us.i.posthog.com";

  const err = error instanceof Error ? error : new Error(String(error));
  const { distinctId, ...extra } = context || {};

  try {
    fetch(`${host.replace(/\/$/, "")}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        event: "$exception",
        distinct_id: distinctId || "system",
        timestamp: new Date().toISOString(),
        properties: {
          // Shape PostHog's error tracking understands.
          $exception_list: [
            {
              type: err.name,
              value: err.message,
              stacktrace: { type: "raw", frames: [] },
            },
          ],
          $exception_message: err.message,
          $exception_type: err.name,
          $exception_stack_trace_raw: err.stack,
          ...extra,
        },
      }),
    }).catch(() => {});
  } catch {
    // never throw from telemetry
  }
}

export interface GenerationErrorReport {
  error: unknown;
  /** The listing owner. clerkId is the PostHog person id (matches posthog.identify on the web). */
  user: { clerkId?: string | null; email?: string | null } | null | undefined;
  listingId: string;
  /** Where it failed, e.g. "image_generation", "re_edit", "card_render", or a generationStage. */
  stage?: string;
  /** BullMQ job name/id. */
  job?: string;
  /** 1-based attempt number. */
  attempt?: number;
}

/**
 * Builds the PostHog properties for a failed generation job. Pure, so it is unit tested; the raw
 * message is kept here (PostHog is internal) while the client only ever sees errorCode.
 */
export function buildGenerationErrorContext(report: GenerationErrorReport): ServerExceptionContext {
  const { error, user, listingId, stage, job, attempt } = report;
  const raw = error instanceof Error ? error.message : String(error);
  return {
    distinctId: user?.clerkId || undefined,
    email: user?.email || undefined,
    listingId,
    stage,
    errorCode: classifyGenerationError(error),
    rawMessage: raw,
    job,
    attempt,
  };
}

/** Reports a failed image-generation / re-edit / card job to PostHog. Fire-and-forget, never throws. */
export function reportGenerationError(report: GenerationErrorReport): void {
  try {
    captureServerException(report.error, buildGenerationErrorContext(report));
  } catch {
    // never throw from telemetry
  }
}
