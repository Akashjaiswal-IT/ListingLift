import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "../../trpc";
import { User, ListingObject, Payment, CreditLedger, runInTransaction } from "@repo/database";
import { enqueueImageGeneration } from "@repo/services";

// Estimates from Google's official per-image prices at ~₹95/$ (Oct 2026); replace with logged token costs.
const EST_IMAGE_COST_INR = 4.5; // one 1K Nano Banana 2.1 call ($0.0336 output + reference-image input + thinking); 2K Pro calls ~₹6.2
const EST_CHECK_COST_INR = 1; // gpt-4.1 fidelity judge, at most once per Gemini call
const EST_TEXT_COST_INR = 1.5; // gpt-4.1 photo analysis + gpt-4.1-mini listing text per listing

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ADJUSTMENT = 100_000; // sanity bound on one admin credit change

/** Escapes user text so it is matched literally inside a Mongo $regex (no regex injection / ReDoS). */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * ONE transaction: balance change + an audited ledger row. A deduction can't take the balance
 * below 0. Positive amounts are written as BONUS, negative as DEBIT. Shared by adjustCredits
 * and grantCreditsByEmail so both go through the same path.
 */
async function applyCreditAdjustment(params: {
  userId: unknown;
  amount: number;
  reason: string;
  adminEmail: string;
}): Promise<number> {
  const { userId, amount, reason, adminEmail } = params;
  const incFields: Record<string, number> = { creditBalance: amount };
  if (amount > 0) incFields.lifetimeCreditsEarned = amount;

  return runInTransaction(async (session) => {
    const user = await User.findOneAndUpdate(
      { _id: userId, ...(amount < 0 ? { creditBalance: { $gte: -amount } } : {}) },
      { $inc: incFields },
      { new: true, session }
    );

    if (!user) {
      const exists = await User.exists({ _id: userId }).session(session);
      throw new TRPCError(
        exists
          ? { code: "BAD_REQUEST", message: "That would take the balance below 0" }
          : { code: "NOT_FOUND", message: "User not found" }
      );
    }

    await CreditLedger.create(
      [
        {
          userId: user._id,
          type: amount >= 0 ? "BONUS" : "DEBIT",
          amount,
          balanceAfter: user.creditBalance,
          description: `Admin adjustment by ${adminEmail}: ${reason}`,
          createdAt: new Date(),
        },
      ],
      { session }
    );
    return user.creditBalance;
  });
}

export const adminRouter = router({
  getStats: adminProcedure.query(async () => {
    const since30Days = new Date(Date.now() - 30 * DAY_MS);
    const [
      totalUsers,
      totalListings,
      completedListings,
      failedListings,
      totalPayments,
      imageTotals,
      payingUsers,
      recentPayments,
    ] = await Promise.all([
        User.countDocuments(),
        ListingObject.countDocuments(),
        ListingObject.countDocuments({ status: "completed" }),
        ListingObject.countDocuments({ status: "failed" }),
        Payment.aggregate([
          { $match: { status: "captured" } },
          { $group: { _id: null, totalPaise: { $sum: "$amountPaise" }, totalCredits: { $sum: "$creditsPurchased" } } },
        ]),
        ListingObject.aggregate([
          { $match: { status: "completed" } },
          // Each image records how many Gemini calls it took (retries); older images have no count, so assume 1.
          {
            $group: {
              _id: null,
              calls: {
                $sum: {
                  $sum: {
                    $map: {
                      input: { $ifNull: ["$generatedImages", []] },
                      as: "img",
                      in: { $ifNull: ["$$img.attempts", 1] },
                    },
                  },
                },
              },
            },
          },
        ]),
        // Distinct users with at least one captured payment.
        Payment.aggregate([
          { $match: { status: "captured" } },
          { $group: { _id: "$userId" } },
          { $count: "count" },
        ]),
        // Payment has mongoose timestamps; createdAt is when the order was placed (capture follows within minutes).
        Payment.aggregate([
          { $match: { status: "captured", createdAt: { $gte: since30Days } } },
          { $group: { _id: null, totalPaise: { $sum: "$amountPaise" } } },
        ]),
      ]);

    const paidUsers: number = payingUsers[0]?.count || 0;
    const revenueLast30DaysRupees = (recentPayments[0]?.totalPaise || 0) / 100;
    const revenueRupees = (totalPayments[0]?.totalPaise || 0) / 100;
    const creditsSold = totalPayments[0]?.totalCredits || 0;
    const geminiCalls: number = imageTotals[0]?.calls || 0;
    const estimatedAiCostRupees =
      geminiCalls * (EST_IMAGE_COST_INR + EST_CHECK_COST_INR) + completedListings * EST_TEXT_COST_INR;

    return {
      totalUsers,
      paidUsers,
      totalListings,
      completedListings,
      failedListings,
      revenueRupees,
      revenueLast30DaysRupees,
      creditsSold,
      estimatedAiCostRupees,
      estimatedProfitRupees: Math.max(0, revenueRupees - estimatedAiCostRupees),
    };
  }),

  getUsers: adminProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(100).default(20),
        search: z.string().trim().max(200).optional(),
      })
    )
    .query(async ({ input }) => {
      const skip = (input.page - 1) * input.limit;
      const query: any = {};

      // Searches ALL users (paginated) by name, email or store; the text is matched literally.
      if (input.search) {
        const pattern = escapeRegex(input.search);
        query.$or = [
          { fullName: { $regex: pattern, $options: "i" } },
          { email: { $regex: pattern, $options: "i" } },
          { storeName: { $regex: pattern, $options: "i" } },
        ];
      }

      const [users, total] = await Promise.all([
        User.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(input.limit)
          .lean(),
        User.countDocuments(query),
      ]);

      return {
        users,
        total,
        page: input.page,
        totalPages: Math.ceil(total / input.limit),
      };
    }),

  getUserById: adminProcedure
    .input(z.object({ userId: z.string() }))
    .query(async ({ input }) => {
      const user = await User.findById(input.userId).lean();
      if (!user) {
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      }

      const recentListings = await ListingObject.find({ userId: input.userId })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();

      return { user, recentListings };
    }),

  adjustCredits: adminProcedure
    .input(
      z.object({
        userId: z.string(),
        amount: z
          .number()
          .int()
          .min(-MAX_ADJUSTMENT)
          .max(MAX_ADJUSTMENT)
          .refine((n) => n !== 0, "Amount can't be 0"),
        reason: z.string().trim().min(1).max(300),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const newBalance = await applyCreditAdjustment({
        userId: input.userId,
        amount: input.amount,
        reason: input.reason,
        adminEmail: ctx.user.email,
      });
      return { success: true, newBalance };
    }),

  // Grant (add only) credits to the account with this exact email, case-insensitive.
  grantCreditsByEmail: adminProcedure
    .input(
      z.object({
        email: z.string().trim().min(3).max(320).email(),
        amount: z.number().int().min(1, "Grant must be at least 1 credit").max(MAX_ADJUSTMENT),
        reason: z.string().trim().min(1, "A reason is required").max(300),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const matches = await User.find({ email: { $regex: `^${escapeRegex(input.email)}$`, $options: "i" } })
        .select("_id email fullName")
        .limit(2)
        .lean();

      if (matches.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: `No user with email ${input.email}` });
      }
      if (matches.length > 1) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "More than one account matches that email; use Adjust Credits on the right row",
        });
      }

      const target = matches[0]!;
      const newBalance = await applyCreditAdjustment({
        userId: target._id,
        amount: input.amount,
        reason: input.reason,
        adminEmail: ctx.user.email,
      });
      return { success: true, newBalance, email: target.email, fullName: target.fullName };
    }),

  getJobs: adminProcedure
    .input(
      z.object({
        status: z.enum(["uploaded", "queued", "processing", "completed", "failed"]).optional(),
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(50).default(20),
      })
    )
    .query(async ({ input }) => {
      const query: any = {};
      if (input.status) query.status = input.status;

      const skip = (input.page - 1) * input.limit;
      const [jobs, total] = await Promise.all([
        ListingObject.find(query)
          .populate("userId", "fullName email storeName")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(input.limit)
          .lean(),
        ListingObject.countDocuments(query),
      ]);

      return {
        jobs,
        total,
        page: input.page,
        totalPages: Math.ceil(total / input.limit),
      };
    }),

  retryJob: adminProcedure
    .input(z.object({ listingObjectId: z.string() }))
    .mutation(async ({ input }) => {
      const listing = await ListingObject.findById(input.listingObjectId);
      if (!listing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Listing not found" });
      }

      listing.status = "queued";
      listing.errorMessage = undefined;
      await listing.save();

      const jobId = await enqueueImageGeneration(String(listing._id));
      listing.bullmqJobId = jobId;
      await listing.save();

      return { success: true, jobId };
    }),
});
