import { SaleOffer, SALE_OFFER_KEY } from "@repo/database";
import { applyPercentOff } from "./pricing/discount";

/** The site-wide sale as the admin set it (whether or not it is in effect right now). */
export interface SaleSettings {
  percent: number;
  enabled: boolean;
  startsAt?: Date;
  endsAt?: Date;
  updatedBy?: string;
  updatedAt?: Date;
}

/** A sale that applies right now. */
export interface ActiveSale {
  percent: number;
  endsAt?: Date;
}

/** On, and inside its window (a missing start or end leaves that side open). */
export function isSaleInEffect(sale: Pick<SaleSettings, "enabled" | "startsAt" | "endsAt">, now: Date): boolean {
  if (!sale.enabled) return false;
  if (sale.startsAt && now < new Date(sale.startsAt)) return false;
  if (sale.endsAt && now >= new Date(sale.endsAt)) return false;
  return true;
}

export async function getSaleSettings(): Promise<SaleSettings | null> {
  const sale = await SaleOffer.findOne({ key: SALE_OFFER_KEY }).lean();
  if (!sale) return null;
  return {
    percent: sale.percent,
    enabled: sale.enabled,
    startsAt: sale.startsAt ?? undefined,
    endsAt: sale.endsAt ?? undefined,
    updatedBy: sale.updatedBy ?? undefined,
    updatedAt: sale.updatedAt,
  };
}

/** The sale that applies at `now`, or null. One small read; no cache needed. */
export async function getActiveSale(now: Date = new Date()): Promise<ActiveSale | null> {
  const sale = await getSaleSettings();
  if (!sale || !isSaleInEffect(sale, now)) return null;
  return { percent: sale.percent, endsAt: sale.endsAt };
}

/** Create or replace the single site-wide sale. Input is validated by the admin route. */
export async function saveSaleSettings(input: {
  percent: number;
  enabled: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
  updatedBy: string;
}): Promise<void> {
  const unset: Record<string, 1> = {};
  if (!input.startsAt) unset.startsAt = 1;
  if (!input.endsAt) unset.endsAt = 1;
  await SaleOffer.updateOne(
    { key: SALE_OFFER_KEY },
    {
      $set: {
        percent: input.percent,
        enabled: input.enabled,
        updatedBy: input.updatedBy,
        ...(input.startsAt ? { startsAt: input.startsAt } : {}),
        ...(input.endsAt ? { endsAt: input.endsAt } : {}),
      },
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    },
    { upsert: true, runValidators: true },
  );
}

export interface ResolvedPrice {
  credits: number;
  listPaise: number;
  finalPaise: number;
  discount?: { percent: number; discountPaise: number };
}

/**
 * The one place that decides what an order charges: the list price (pack or top-up, worked
 * out by the caller) with the sale in effect at `now` applied, if any.
 */
export async function resolveOrderPrice(params: {
  credits: number;
  listPaise: number;
  now?: Date;
}): Promise<ResolvedPrice> {
  const { credits, listPaise } = params;
  const sale = await getActiveSale(params.now ?? new Date());
  if (!sale) return { credits, listPaise, finalPaise: listPaise };

  const finalPaise = applyPercentOff(listPaise, sale.percent);
  return {
    credits,
    listPaise,
    finalPaise,
    discount: { percent: sale.percent, discountPaise: listPaise - finalPaise },
  };
}
