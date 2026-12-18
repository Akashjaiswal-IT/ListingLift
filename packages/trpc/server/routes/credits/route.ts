import { router, publicProcedure, protectedProcedure } from "../../trpc";
import { getCreditPacks, getActiveSale, applyPercentOff, type CreditPack } from "@repo/services";
import { User } from "@repo/database";

/** A pack as buyers see it: sale fields are present only while a sale applies. */
type PackWithSale = CreditPack & { salePriceRupees?: number; salePerCreditRupees?: number };

export const creditsRouter = router({
  /**
   * The packs at their normal prices plus, while a site-wide sale applies, its percentage and
   * each pack's sale price - computed with the same rounding the order uses, so shown = charged.
   */
  getPacks: publicProcedure.query(async () => {
    const sale = await getActiveSale();
    const packs = getCreditPacks().map((pack): PackWithSale => {
      if (!sale) return pack;
      const salePaise = applyPercentOff(pack.amountPaise, sale.percent);
      return {
        ...pack,
        salePriceRupees: salePaise / 100,
        salePerCreditRupees: Math.round((salePaise / 100 / pack.credits) * 100) / 100,
      };
    });
    return { packs, sale: sale ? { percent: sale.percent, endsAt: sale.endsAt ?? null } : null };
  }),

  getBalance: protectedProcedure.query(async ({ ctx }) => {
    const user = await User.findById(ctx.user._id).select("creditBalance");
    return {
      balance: user?.creditBalance ?? 0,
    };
  }),
});
