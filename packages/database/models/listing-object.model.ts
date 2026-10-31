import mongoose, { Schema, Document, Types, Model } from "mongoose";

// --- Sub-document interfaces ---

export interface IOriginalImage {
  s3Key: string;
  fileName: string;
  url: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  fileSizeBytes?: number;
  mimeType?: string;
}

export interface IGeneratedImage {
  _id: Types.ObjectId;       // Mongoose auto-generates, needed for re-edit targeting
  s3Key: string;
  url: string;
  thumbnailUrl?: string;
  variationType: string;     // "studio_white" | "studio_premium" | "lifestyle" | "custom"
  promptUsed: string;        // the enhanced prompt that generated this
  interactionId: string;     // Gemini/Nano Banana conversation session ID for multi-turn editing
  isLatest: boolean;         // true = currently shown; false = hidden history
  replacedBy?: Types.ObjectId; // points to the newer version if re-edited
  fidelityIssues?: string[];   // product changes the fidelity check still flagged on this image
  fidelityStatus?: "verified" | "issues" | "not_verified"; // absent on images made before fidelity tracking
  attempts?: number;
  createdAt: Date;
}

// Mirrors ProductInventory in @repo/services (ai/product-inventory.ts); duplicated because database must not import services.
export interface IProductInventory {
  category: string;
  material: string;
  colours: string[];
  details: string[];
  counts: { item: string; count: number }[];
  exactText: string[];
  wear: string[];
  smallPrint?: boolean;
}

export interface IAiGeneratedText {
  seoTitle: string;
  seoDescription: string;
  keyFeatures: string[];
  keywords: string[];
  meeshoListing: {
    title: string;
    description: string;
    category?: string;
    subcategory?: string;
  };
  whatsappCaption: string;
  instagramCaption: string;
  instagramHashtags: string[];
}

export interface ISocialCard {
  s3Key: string;
  url: string;
  templateId?: string;
  generatedAt: Date;
}

// --- Main document ---

export interface IListingObject extends Document {
  userId: Types.ObjectId;
  type: "listing_product" | "listing_kit";

  // Status tracking
  status: "uploaded" | "queued" | "processing" | "completed" | "failed";
  textStatus: "pending" | "streaming" | "completed" | "failed";

  // Step 1: Upload
  originalImages: IOriginalImage[];

  // Step 2: User input (all collected upfront)
  userTitle: string;
  userDescription?: string;
  userPrompt?: string;       // custom prompt for image gen: "premium studio", "pink bg"
  price?: number;            // in rupees
  discountPrice?: number;    // sale price
  sizes?: string[];          // ["S", "M", "L", "XL"]
  variants?: string[];       // ["Red", "Blue"]
  ctaText?: string;          // "Order Now via WhatsApp"
  templateId?: string;       // card template id, e.g. "studio-auto" (retired ids are mapped by the renderer)
  keepWear?: boolean;        // keep scratches/scuffs instead of making the product look new
  qualityMode?: "standard" | "pro";
  productInventory?: IProductInventory | null;
  // Product category (absent on listings made before categories = "general").
  // Mirrors ProductCategory / CategoryDetails in @repo/services (category/category.ts); validated there.
  category?: "general" | "clothing" | "jewellery" | "electronics";
  categoryDetails?: Record<string, unknown> | null;
  /** Generated image the seller chose for social cards; absent = default (the white shot). */
  cardSourceImageId?: Types.ObjectId;

  // Step 3: AI-generated text (streamed via SSE, persisted)
  aiGeneratedText?: IAiGeneratedText;

  // Step 4: Generated images (via BullMQ worker, persisted)
  generatedImages: IGeneratedImage[];

  // Cards (generated after image gen completes, in same BullMQ job)
  whatsappCard?: ISocialCard;
  instagramPost?: ISocialCard;    // 1:1
  instagramStory?: ISocialCard;   // 9:16

  // LLM prompt enhancement
  enhancedPrompt?: string;        // the prompt OpenAI Vision generated for Gemini

  // Credit tracking
  creditsCharged: number;
  creditsRefunded: boolean;

  // Job tracking
  bullmqJobId?: string;
  errorMessage?: string;      // internal only: never returned to clients
  errorCode?: "busy" | "photo_unreadable" | "no_product_found" | "generation_failed";
  retryCount: number;
  generationStage?: "preparing" | "enhancing_prompt" | "rendering_images" | "rendering_cards" | "done";

  // Re-edit status tracking
  reEditStatus?: {
    status: "idle" | "processing" | "completed" | "failed";
    jobId?: string;
    targetImageId?: string;
    newImageId?: string;
    errorMessage?: string;
    /** Id of the credit charge for this re-edit; its refund is keyed on it so it can happen only once. */
    chargeId?: string;
    updatedAt?: Date;
  };

  // SEO regeneration rate limit counter
  seoRegenerateCount?: number;

  createdAt: Date;
  updatedAt: Date;
}

const OriginalImageSchema = new Schema<IOriginalImage>(
  {
    s3Key: { type: String, required: true },
    fileName: { type: String, required: true },
    url: { type: String, required: true },
    thumbnailUrl: { type: String },
    width: { type: Number },
    height: { type: Number },
    fileSizeBytes: { type: Number },
    mimeType: { type: String },
  },
  { _id: false }
);

const GeneratedImageSchema = new Schema<IGeneratedImage>({
  s3Key: { type: String, required: true },
  url: { type: String, required: true },
  thumbnailUrl: { type: String },
  variationType: { type: String, required: true },
  promptUsed: { type: String, required: true },
  interactionId: { type: String, required: true }, // Gemini session ID for re-edit continuity
  isLatest: { type: Boolean, default: true },
  replacedBy: { type: Schema.Types.ObjectId, ref: "ListingObject" },
  fidelityIssues: { type: [String], default: undefined },
  fidelityStatus: { type: String, enum: ["verified", "issues", "not_verified"] },
  attempts: { type: Number },
  createdAt: { type: Date, default: Date.now },
});

const AiGeneratedTextSchema = new Schema<IAiGeneratedText>(
  {
    seoTitle: { type: String },
    seoDescription: { type: String },
    keyFeatures: [{ type: String }],
    keywords: [{ type: String }],
    meeshoListing: {
      title: { type: String },
      description: { type: String },
      category: { type: String },
      subcategory: { type: String },
    },
    whatsappCaption: { type: String },
    instagramCaption: { type: String },
    instagramHashtags: [{ type: String }],
  },
  { _id: false }
);

const SocialCardSchema = new Schema<ISocialCard>(
  {
    s3Key: { type: String, required: true },
    url: { type: String, required: true },
    templateId: { type: String },
    generatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ListingObjectSchema = new Schema<IListingObject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["listing_product", "listing_kit"],
      required: true,
    },

    // Status
    status: {
      type: String,
      enum: ["uploaded", "queued", "processing", "completed", "failed"],
      default: "uploaded",
    },
    textStatus: {
      type: String,
      enum: ["pending", "streaming", "completed", "failed"],
      default: "pending",
    },

    // Step 1
    originalImages: [OriginalImageSchema],

    // Step 2
    userTitle: { type: String },
    userDescription: { type: String },
    userPrompt: { type: String },
    price: { type: Number },
    discountPrice: { type: Number },
    sizes: [{ type: String }],
    variants: [{ type: String }],
    ctaText: { type: String },
    templateId: { type: String, default: "studio-auto" },
    keepWear: { type: Boolean, default: false },
    qualityMode: { type: String, enum: ["standard", "pro"], default: "standard" },
    productInventory: { type: Schema.Types.Mixed },
    category: { type: String, enum: ["general", "clothing", "jewellery", "electronics"], default: "general" },
    categoryDetails: { type: Schema.Types.Mixed },
    cardSourceImageId: { type: Schema.Types.ObjectId },

    // Step 3
    aiGeneratedText: AiGeneratedTextSchema,

    // Step 4
    generatedImages: [GeneratedImageSchema],

    // Cards
    whatsappCard: SocialCardSchema,
    instagramPost: SocialCardSchema,
    instagramStory: SocialCardSchema,

    // Prompt enhancement
    enhancedPrompt: { type: String },

    // Credits
    creditsCharged: { type: Number, required: true, default: 0 },
    creditsRefunded: { type: Boolean, default: false },

    // Job tracking
    bullmqJobId: { type: String },
    errorMessage: { type: String },
    errorCode: { type: String, enum: ["busy", "photo_unreadable", "no_product_found", "generation_failed"] },
    retryCount: { type: Number, default: 0 },
    generationStage: {
      type: String,
      enum: ["preparing", "enhancing_prompt", "rendering_images", "rendering_cards", "done"],
    },

    // Re-edit tracking
    reEditStatus: {
      status: {
        type: String,
        enum: ["idle", "processing", "completed", "failed"],
        default: "idle",
      },
      jobId: { type: String },
      targetImageId: { type: String },
      newImageId: { type: String },
      errorMessage: { type: String },
      chargeId: { type: String },
      updatedAt: { type: Date },
    },

    // SEO regeneration rate limit counter (defaults to 0)
    seoRegenerateCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// Compound index for user's listing history, sorted by newest first
ListingObjectSchema.index({ userId: 1, createdAt: -1 });
// Index for BullMQ job lookup
ListingObjectSchema.index({ bullmqJobId: 1 }, { sparse: true });
// Index for admin: filter by status
ListingObjectSchema.index({ status: 1 });

export const ListingObject: Model<IListingObject> =
  (mongoose.models.ListingObject as Model<IListingObject>) ||
  mongoose.model<IListingObject>("ListingObject", ListingObjectSchema);
