import { Job, Worker } from "bullmq";
import { logger } from "@repo/logger";
import { ListingObject, User } from "@repo/database";
import {
  fetchBufferFromR2,
  uploadBufferToR2,
  optimizeForAi,
  generateThumbnail,
  analyzeProductPhotos,
  generateStudioImages,
  generateListingText,
  renderSocialCards,
  refundListingCharge,
  IMAGE_GENERATION_MAX_ATTEMPTS,
  DEFAULT_TEMPLATE_ID,
  geminiCapacityWaitMs,
  estimateGeminiCallUsd,
  readCategoryDetails,
  planCategoryShots,
  splitFeatures,
  categoryCopyFacts,
  generateCategoryImages,
  classifyGenerationError,
  reportGenerationError,
} from "@repo/services";

export interface ProcessorHooks {
  /** Pause this queue for `ms` (BullMQ manual rate limit). */
  rateLimit: (ms: number) => Promise<void>;
}

type GenerationStage = "preparing" | "enhancing_prompt" | "rendering_images" | "rendering_cards";

// Cheap progress marker so the UI can show which phase is running (or which one failed)
async function setStage(listingObjectId: string, stage: GenerationStage) {
  try {
    await ListingObject.updateOne({ _id: listingObjectId }, { $set: { generationStage: stage } });
  } catch (err) {
    logger.warn(`Could not record generation stage "${stage}" for listing ${listingObjectId}`, { err });
  }
}

export async function processImageGeneration(job: Job<{ listingObjectId: string }>, hooks?: ProcessorHooks) {
  const { listingObjectId } = job.data;
  logger.info(`Starting image and SEO text generation for listing: ${listingObjectId} (Attempt ${job.attemptsMade + 1})`);

  const listing = await ListingObject.findById(listingObjectId);
  if (!listing) {
    throw new Error(`Listing object not found: ${listingObjectId}`);
  }

  // Gemini already at its shared limit? Put the job back in the queue BEFORE doing any work: it
  // doesn't use up an attempt or trigger a refund, and it starts again once there is room.
  if (hooks) {
    const waitMs = await geminiCapacityWaitMs(estimateGeminiCallUsd(listing.qualityMode === "pro" ? "2K" : "1K"));
    if (waitMs > 0) {
      logger.info(`Gemini at capacity; delaying job ${job.id} by ${waitMs}ms`);
      await hooks.rateLimit(waitMs);
      throw Worker.RateLimitError();
    }
  }

  // Update status to processing
  await ListingObject.updateOne(
    { _id: listingObjectId },
    { $set: { status: "processing", textStatus: "streaming", generationStage: "preparing" } }
  );

  try {
    // 1. Fetch original images from R2
    if (!listing.originalImages || listing.originalImages.length === 0) {
      throw new Error("No original images found on listing object");
    }

    const originalBuffers: Buffer[] = [];
    for (const original of listing.originalImages) {
      try {
        const buf = await fetchBufferFromR2(original.s3Key);
        originalBuffers.push(buf);
      } catch (err) {
        logger.error(`Failed to fetch original image from R2: ${original.s3Key}`, { err });
      }
    }

    if (originalBuffers.length === 0) {
      throw new Error("Failed to load any original image buffers from storage");
    }
    // Category shot lists depend on photo order (photo 2 = the back), so a missing photo must
    // fail the attempt (retried, then refunded) rather than silently re-using the front photo.
    if (listing.category && listing.category !== "general" && originalBuffers.length < listing.originalImages.length) {
      throw new Error("Failed to load all original image buffers from storage");
    }

    // 2. Optimize images for AI
    const optimizedBuffers = await Promise.all(
      originalBuffers.map((b) => optimizeForAi(b))
    );

    // Category (absent on old listings = general = the original pipeline, unchanged)
    const categoryDetails = readCategoryDetails(listing.category, listing.categoryDetails);
    const categoryShots =
      categoryDetails.category === "general"
        ? null
        : planCategoryShots({
            category: categoryDetails.category,
            type: listing.type,
            photoCount: optimizedBuffers.length,
            featureCount: categoryDetails.category === "electronics" ? categoryDetails.electronics.features.length : undefined,
          });
    const panelCount = categoryShots?.filter((s) => s.kind === "feature_panel").length ?? 0;
    const featureGroups =
      categoryDetails.category === "electronics" && panelCount > 0
        ? splitFeatures(categoryDetails.electronics.features, panelCount)
        : undefined;

    // 3. Photo analysis with OpenAI Vision: scene prompt, product inventory, product boxes
    await setStage(listingObjectId, "enhancing_prompt");
    logger.info(`Analyzing product photos for ${listing.userTitle}...`);
    const analysis = await analyzeProductPhotos({
      imageBuffers: optimizedBuffers,
      userTitle: listing.userTitle,
      userDescription: listing.userDescription,
      userPrompt: listing.userPrompt,
      categoryDetails,
      featureGroups,
    });
    if (analysis.styledScene) {
      logger.info(`Styled scene for ${listingObjectId}: ${analysis.styledScene.setting} (${analysis.styledScene.whyItFits})`);
    }
    const enhancedPrompt = analysis.scenePrompt;
    const keepWear = !!listing.keepWear;
    const qualityMode = listing.qualityMode === "pro" ? "pro" : "standard";
    logger.info(`Enhanced prompt generated: "${enhancedPrompt.slice(0, 100)}..."`);

    // 4. Generate Studio Images with Gemini AND SEO Deliverables with OpenAI concurrently
    await setStage(listingObjectId, "rendering_images");
    const imageCount = categoryShots
      ? categoryShots.length // category shot list (2 Quick / 6 Kit)
      : listing.type === "listing_product"
      ? 2 // Quick Generate: 2 studio variations
      : Math.min(listing.originalImages.length * 2, 6); // Kit: 2 variations per photo, max 6

    logger.info(`Generating ${imageCount} studio images with Gemini and SEO listing copy with OpenAI...`);
    const user = await User.findById(listing.userId);

    const [generatedOutputs, generatedText] = await Promise.all([
      categoryShots && categoryDetails.category !== "general"
        ? generateCategoryImages({
            originalImages: optimizedBuffers,
            shots: categoryShots,
            details: categoryDetails,
            scenePrompt: enhancedPrompt,
            lifestylePrompt: analysis.lifestylePrompt,
            styling: analysis.styling,
            productInventory: analysis.inventory,
            productBoxes: analysis.productBoxes,
            keepWear,
            qualityMode,
            featureGroups,
          })
        : generateStudioImages({
            originalImages: optimizedBuffers,
            prompt: enhancedPrompt,
            count: imageCount,
            multiAngle: listing.type === "listing_kit",
            productInventory: analysis.inventory,
            productBoxes: analysis.productBoxes,
            keepWear,
            qualityMode,
            lifestylePrompt: analysis.lifestylePrompt,
          }),
      generateListingText({
        userTitle: listing.userTitle || "Product",
        userDescription: listing.userDescription,
        userPrompt: listing.userPrompt,
        price: listing.price,
        discountPrice: listing.discountPrice,
        sizes: listing.sizes,
        variants: listing.variants,
        ctaText: listing.ctaText || user?.defaultCta?.text,
        storeName: user?.storeName,
        whatsappNumber: user?.whatsappNumber,
        instagramHandle: user?.instagramHandle,
        originalImageUrls: listing.originalImages.map((img) => img.url),
        language: user?.cardSettings?.language === "hi" ? "hi" : "en",
        productInventory: analysis.inventory,
        sellerFacts: {
          cod: user?.cardSettings?.cod === true,
          freeDelivery: user?.cardSettings?.freeDelivery === true,
          easyReturns: user?.cardSettings?.easyReturns === true,
          madeInIndia: user?.cardSettings?.madeInIndia === true,
        },
        sellerProductFacts: categoryCopyFacts(categoryDetails),
      }),
    ]);
    logger.info(`OpenAI generated SEO Title: "${generatedText.seoTitle}"`);

    // 5. Upload generated images & thumbnails to R2
    const generatedImagesDocs = [];
    for (let i = 0; i < generatedOutputs.length; i++) {
      const output = generatedOutputs[i]!;
      const s3Key = `generated/${listing._id}/studio_${i + 1}_${Date.now()}.jpg`;
      const thumbKey = `generated/${listing._id}/thumb_studio_${i + 1}_${Date.now()}.webp`;

      const [imgUpload, thumbBuffer] = await Promise.all([
        uploadBufferToR2(s3Key, output.buffer, "image/jpeg"),
        generateThumbnail(output.buffer, 360, 360),
      ]);

      const thumbUpload = await uploadBufferToR2(thumbKey, thumbBuffer, "image/webp");

      generatedImagesDocs.push({
        s3Key: imgUpload.s3Key,
        url: imgUpload.publicUrl,
        thumbnailUrl: thumbUpload.publicUrl,
        variationType: output.variationType,
        promptUsed: output.promptUsed,
        interactionId: output.interactionId,
        ...(output.fidelityIssues?.length ? { fidelityIssues: output.fidelityIssues } : {}),
        fidelityStatus: output.fidelityStatus,
        attempts: output.attempts,
        isLatest: true,
        createdAt: new Date(),
      });
    }

    // 6. Generate Social Cards
    await setStage(listingObjectId, "rendering_cards");
    // The pure-white-background shot gives the cleanest product cutout on cards
    const primaryImgBuffer =
      generatedOutputs.find((o) => o.variationType === "studio_white")?.buffer ||
      generatedOutputs[0]?.buffer ||
      optimizedBuffers[0]!;
    const templateId = (listing as any).templateId || DEFAULT_TEMPLATE_ID;
    // Cards are a bonus on top of the paid studio images: if they fail, finish the listing without
    // them (the seller can regenerate cards later) instead of failing and re-paying for Gemini.
    let cardFields: Record<string, unknown> = {};
    try {
      const renderedCards = await renderSocialCards({
        productImage: primaryImgBuffer,
        productTitle: listing.userTitle || "Product",
        price: listing.price,
        discountPrice: listing.discountPrice,
        ctaText: listing.ctaText || user?.defaultCta?.text,
        templateId,
        sellerInfo: {
          storeName: user?.storeName,
          whatsappNumber: user?.whatsappNumber,
          instagramHandle: user?.instagramHandle,
        },
        language: user?.cardSettings?.language ?? "en",
        trustBadges: {
          cod: user?.cardSettings?.cod === true,
          freeDelivery: user?.cardSettings?.freeDelivery === true,
          easyReturns: user?.cardSettings?.easyReturns === true,
          madeInIndia: user?.cardSettings?.madeInIndia === true,
        },
      });

      const waKey = `cards/${listing._id}/wa_${Date.now()}.jpg`;
      const igPostKey = `cards/${listing._id}/ig_post_${Date.now()}.jpg`;
      const igStoryKey = `cards/${listing._id}/ig_story_${Date.now()}.jpg`;

      const [waUpload, igPostUpload, igStoryUpload] = await Promise.all([
        uploadBufferToR2(waKey, renderedCards.whatsappCard, "image/jpeg"),
        uploadBufferToR2(igPostKey, renderedCards.instagramPost, "image/jpeg"),
        uploadBufferToR2(igStoryKey, renderedCards.instagramStory, "image/jpeg"),
      ]);
      const card = (upload: { s3Key: string; publicUrl: string }) => ({
        s3Key: upload.s3Key,
        url: upload.publicUrl,
        templateId,
        generatedAt: new Date(),
      });
      cardFields = { whatsappCard: card(waUpload), instagramPost: card(igPostUpload), instagramStory: card(igStoryUpload) };
    } catch (cardErr) {
      logger.error(`Card rendering failed for listing ${listingObjectId}; completing without cards`, { cardErr });
      reportGenerationError({
        error: cardErr,
        user: user ? { clerkId: user.clerkId, email: user.email } : null,
        listingId: listingObjectId,
        stage: "card_render",
        job: "image-generation",
        attempt: job.attemptsMade + 1,
      });
    }

    // 7. Update ListingObject to completed with BOTH images and SEO text deliverables
    await ListingObject.updateOne(
      { _id: listing._id },
      {
        $set: {
          status: "completed",
          generationStage: "done",
          errorCode: null,
          textStatus: "completed",
          aiGeneratedText: generatedText,
          enhancedPrompt,
          productInventory: analysis.inventory,
          generatedImages: generatedImagesDocs,
          ...cardFields,
        },
      }
    );

    logger.info(`Listing ${listingObjectId} generation with images and text completed successfully!`);
  } catch (error: any) {
    logger.error(`Error in image generation job for listing ${listingObjectId}:`, {
      message: error?.message || String(error),
      stack: error?.stack,
    });
    const owner = await User.findById(listing.userId).select("clerkId email").lean().catch(() => null);
    reportGenerationError({
      error,
      user: owner ? { clerkId: owner.clerkId, email: owner.email } : null,
      listingId: listingObjectId,
      stage: "image_generation",
      job: "image-generation",
      attempt: job.attemptsMade + 1,
    });
    await handleJobFailure(listingObjectId, error, job);
    throw error;
  }
}

async function handleJobFailure(listingObjectId: string, error: any, job: Job) {
  const retryCount = (job.attemptsMade || 0) + 1;
  const maxRetries = job.opts.attempts || IMAGE_GENERATION_MAX_ATTEMPTS;
  const errorMessage = error.message || "Image generation failed";
  const errorCode = classifyGenerationError(error);

  if (retryCount < maxRetries) {
    // More attempts coming: keep the listing in the queue
    await ListingObject.updateOne(
      { _id: listingObjectId },
      { $set: { status: "queued", errorMessage, errorCode, retryCount } }
    );
    return;
  }

  // Final attempt: refund and mark failed in ONE transaction (exactly once - a second call, a
  // re-run of the job or the reconciler matches nothing), so the UI never sees "failed" without
  // the refund and a crash can't leave the listing marked refunded without the credits.
  try {
    const res = await refundListingCharge({ listingObjectId, reason: "failed", errorMessage, retryCount });
    if (res.refunded) logger.info(`Refunded ${res.amount} credits for listing ${listingObjectId}`);
  } catch (refundErr) {
    // The reconciler retries refunds for failed, unrefunded listings.
    logger.error("Failed to refund credits after job failure:", { refundErr });
  }

  // Nothing was charged / already refunded (or the refund errored): still mark it failed.
  await ListingObject.updateOne(
    { _id: listingObjectId, status: { $ne: "failed" } },
    { $set: { status: "failed", errorMessage, errorCode, retryCount } }
  );
}
