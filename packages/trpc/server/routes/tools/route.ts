import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../../trpc";
import {
  generateListingText,
  FREE_WRITER_MODEL,
  FREE_WRITER_TIERS,
  peekQuota,
  consumeQuota,
  type QuotaStatus,
  type QuotaTierName,
} from "@repo/services";

/** Quota scope (Redis key prefix) of the free listing copy writer. */
export const FREE_WRITER_SCOPE = "free_writer";

const writerInput = z.object({
  productName: z.string().trim().min(2, "Please enter the product name").max(120),
  features: z.array(z.string().trim().min(1).max(80)).max(5).default([]),
  language: z.enum(["en", "hi"]).default("en"),
});

function waitText(seconds: number): string {
  if (seconds >= 2 * 86400) return `${Math.ceil(seconds / 86400)} days`;
  if (seconds >= 3600) return `${Math.ceil(seconds / 3600)} hours`;
  return `${Math.max(1, Math.ceil(seconds / 60))} minutes`;
}

const LIMIT_OF: Record<QuotaTierName, number> = Object.fromEntries(FREE_WRITER_TIERS.map((t) => [t.name, t.limit])) as Record<
  QuotaTierName,
  number
>;

function limitMessage(status: QuotaStatus): string {
  const tier = status.blockedBy ?? "day";
  const wait = waitText(status.resetInSeconds ?? 0);
  const label = { day: "today's", week: "this week's", month: "this month's", year: "this year's" }[tier];
  const base = `You've used ${label} ${LIMIT_OF[tier]} free tries. Your next free try is in ${wait}.`;
  return tier === "year"
    ? `${base} Your listing kit writes this copy (and makes the studio photos) for every product you generate.`
    : base;
}

export const toolsRouter = router({
  /** How many free writer tries are left (null when the counters can't be read right now). */
  writerQuota: protectedProcedure.query(async ({ ctx }) => {
    try {
      return await peekQuota(FREE_WRITER_SCOPE, String(ctx.user._id));
    } catch {
      return null;
    }
  }),

  /**
   * Free listing title/description writer: same text harness as the paid kit (prompts, JSON,
   * sanitizer, tracking) with the cheapest model. Only successful generations count toward the
   * 3/day, 9/week, 27/month, 81/year limits; credits are never touched.
   */
  writeListingCopy: protectedProcedure.input(writerInput).mutation(async ({ ctx, input }) => {
    const userId = String(ctx.user._id);

    let status: QuotaStatus;
    try {
      status = await peekQuota(FREE_WRITER_SCOPE, userId);
    } catch {
      // Fail closed: a free AI feature must never become unlimited when the counters are down.
      throw new TRPCError({
        code: "SERVICE_UNAVAILABLE",
        message: "The free writer is busy right now. Please try again in a few minutes.",
      });
    }
    if (!status.allowed) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: limitMessage(status) });
    }

    let text;
    try {
      text = await generateListingText(
        {
          userTitle: input.productName,
          // The seller's own facts, so the copy only describes what they told us.
          sellerProductFacts: input.features,
          originalImageUrls: [],
          language: input.language,
        },
        { model: FREE_WRITER_MODEL }
      );
    } catch {
      // SERVICE_UNAVAILABLE (not INTERNAL_SERVER_ERROR) so the web shows this message as-is.
      throw new TRPCError({
        code: "SERVICE_UNAVAILABLE",
        message: "We couldn't write your listing right now. This try was not counted — please try again.",
      });
    }

    try {
      await consumeQuota(FREE_WRITER_SCOPE, userId);
    } catch (err) {
      // The copy was made; never fail the seller's request because the counter couldn't be updated.
      console.warn("[tools.writeListingCopy] could not record free use:", err);
    }

    const remaining = Object.fromEntries(
      Object.entries(status.remaining).map(([k, v]) => [k, Math.max(0, v - 1)])
    ) as QuotaStatus["remaining"];

    return {
      seoTitle: text.seoTitle,
      seoDescription: text.seoDescription,
      keyFeatures: text.keyFeatures ?? [],
      keywords: text.keywords ?? [],
      remaining,
    };
  }),
});
