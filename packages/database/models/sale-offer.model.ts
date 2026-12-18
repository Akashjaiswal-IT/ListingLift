import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * The one site-wide percentage sale. There is only ever one document (key "site"):
 * the admin edits it in place, so "only one sale at a time" needs no extra rule.
 */
export const SALE_OFFER_KEY = "site";

export interface ISaleOffer extends Document {
  key: string;
  percent: number; // whole number, 1-95
  enabled: boolean;
  startsAt?: Date;
  endsAt?: Date;
  updatedBy?: string; // admin email
  createdAt: Date;
  updatedAt: Date;
}

const SaleOfferSchema = new Schema<ISaleOffer>(
  {
    key: { type: String, required: true, unique: true, default: SALE_OFFER_KEY },
    percent: { type: Number, required: true, min: 1, max: 95 },
    enabled: { type: Boolean, required: true, default: false },
    startsAt: { type: Date },
    endsAt: { type: Date },
    updatedBy: { type: String },
  },
  { timestamps: true },
);

export const SaleOffer: Model<ISaleOffer> =
  (mongoose.models.SaleOffer as Model<ISaleOffer>) ||
  mongoose.model<ISaleOffer>("SaleOffer", SaleOfferSchema);
