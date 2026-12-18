import { describe, it, expect, vi, beforeEach } from "vitest";

const findOne = vi.fn();
const updateOne = vi.fn();
const chargeAndClaimReEdit = vi.fn();
const enqueueReEdit = vi.fn();
const checkRateLimit = vi.fn();
const isQueueOverloaded = vi.fn();

vi.mock("@repo/database", async () => {
  const actual = await vi.importActual<typeof import("@repo/database")>("@repo/database");
  return {
    Types: actual.Types,
    ListingObject: {
      findOne: (...args: unknown[]) => findOne(...args),
      updateOne: (...args: unknown[]) => updateOne(...args),
    },
  };
});

vi.mock("@repo/services", async () => {
  const pricing = await import("../../services/credit.service");
  const charges = await import("../../services/charges.service");
  const category = await import("../../services/category/category");
  return {
    categoryDetailsSchema: category.categoryDetailsSchema,
    minPhotosFor: category.minPhotosFor,
    readCategoryDetails: category.readCategoryDetails,
    categoryCopyFacts: category.categoryCopyFacts,
    calculateGenerationCredits: pricing.calculateGenerationCredits,
    RE_EDIT_CREDIT_COST: pricing.RE_EDIT_CREDIT_COST,
    InsufficientCreditsError: pricing.InsufficientCreditsError,
    ListingBusyError: charges.ListingBusyError,
    REEDIT_STALE_MS: charges.REEDIT_STALE_MS,
    DEFAULT_TEMPLATE_ID: "studio-auto",
    chargeAndClaimListing: vi.fn(),
    refundListingCharge: vi.fn(),
    chargeAndClaimReEdit: (...args: unknown[]) => chargeAndClaimReEdit(...args),
    refundReEditCharge: vi.fn(),
    isQueueOverloaded: (...args: unknown[]) => isQueueOverloaded(...args),
    enqueueImageGeneration: vi.fn(),
    enqueueReEdit: (...args: unknown[]) => enqueueReEdit(...args),
    checkRateLimit: (...args: unknown[]) => checkRateLimit(...args),
    generateListingText: vi.fn(),
    captureServerException: vi.fn(),
    IMAGE_GENERATION_MAX_ATTEMPTS: 3,
  };
});

import { Types } from "@repo/database";
import { generateRouter } from "../server/routes/generate/route";

function caller() {
  return generateRouter.createCaller({ clerkUserId: "clerk_1", user: { _id: "user1" }, auth: null } as any);
}

const PREV = new Types.ObjectId();
const CUR = new Types.ObjectId();

function listingWithVersions(overrides: Record<string, unknown> = {}) {
  return {
    _id: new Types.ObjectId(),
    userId: "user1",
    generatedImages: [
      { _id: PREV, isLatest: false, replacedBy: CUR, variationType: "studio_white" },
      { _id: CUR, isLatest: true, variationType: "studio_white" },
    ],
    reEditStatus: { status: "completed", targetImageId: String(PREV), updatedAt: new Date() },
    save: vi.fn(),
    ...overrides,
  } as Record<string, any>;
}

beforeEach(() => {
  vi.clearAllMocks();
  checkRateLimit.mockResolvedValue({ allowed: true, limit: 30, resetInSeconds: 0 });
  isQueueOverloaded.mockResolvedValue(false);
  updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
});

describe("generate.undoReEdit", () => {
  it("flips only the two version flags with a guarded update (no whole-document save)", async () => {
    const listing = listingWithVersions();
    findOne.mockResolvedValue(listing);

    const res = await caller().undoReEdit({ listingObjectId: String(listing._id), generatedImageId: String(CUR) });

    expect(res).toEqual({ success: true, restoredImageId: String(PREV) });
    expect(listing.save).not.toHaveBeenCalled();
    expect(updateOne).toHaveBeenCalledTimes(1);
    const [filter, update, opts] = updateOne.mock.calls[0]!;
    expect(filter.$and).toEqual([
      { generatedImages: { $elemMatch: { _id: CUR, isLatest: { $ne: false } } } },
      { generatedImages: { $elemMatch: { _id: PREV, replacedBy: CUR } } },
    ]);
    expect(update).toEqual({
      $set: { "generatedImages.$[prev].isLatest": true, "generatedImages.$[cur].isLatest": false },
      $unset: { "generatedImages.$[prev].replacedBy": "" },
    });
    expect(opts).toEqual({ arrayFilters: [{ "prev._id": PREV }, { "cur._id": CUR }] });
  });

  it("returns CONFLICT (nothing lost) when the images changed after they were read", async () => {
    findOne.mockResolvedValue(listingWithVersions());
    updateOne.mockResolvedValue({ matchedCount: 0, modifiedCount: 0 });

    await expect(
      caller().undoReEdit({ listingObjectId: "l1", generatedImageId: String(CUR) })
    ).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("refresh") });
  });

  it("refuses while a re-edit of that image is still running", async () => {
    findOne.mockResolvedValue(
      listingWithVersions({ reEditStatus: { status: "processing", targetImageId: String(CUR), updatedAt: new Date() } })
    );

    await expect(
      caller().undoReEdit({ listingObjectId: "l1", generatedImageId: String(CUR) })
    ).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("still being re-edited") });
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("allows undo when the running re-edit slot is stale (crashed job)", async () => {
    const old = new Date(Date.now() - 20 * 60 * 1000);
    findOne.mockResolvedValue(
      listingWithVersions({ reEditStatus: { status: "processing", targetImageId: String(CUR), updatedAt: old } })
    );

    await expect(
      caller().undoReEdit({ listingObjectId: "l1", generatedImageId: String(CUR) })
    ).resolves.toMatchObject({ success: true });
  });

  it("still rejects undo of a non-current image or one with no earlier version", async () => {
    findOne.mockResolvedValue(listingWithVersions());
    await expect(
      caller().undoReEdit({ listingObjectId: "l1", generatedImageId: String(PREV) })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    findOne.mockResolvedValue(listingWithVersions({ generatedImages: [{ _id: CUR, isLatest: true }] }));
    await expect(
      caller().undoReEdit({ listingObjectId: "l1", generatedImageId: String(CUR) })
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringContaining("no earlier version") });
    expect(updateOne).not.toHaveBeenCalled();
  });
});

describe("generate.reEditImage", () => {
  it("rejects a replaced (older) version before charging anything", async () => {
    findOne.mockResolvedValue(listingWithVersions());

    await expect(
      caller().reEditImage({ listingObjectId: "l1", generatedImageId: String(PREV), newPrompt: "brighter" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringContaining("not been charged") });
    expect(chargeAndClaimReEdit).not.toHaveBeenCalled();
    expect(enqueueReEdit).not.toHaveBeenCalled();
  });

  it("charges and queues a re-edit of the current version as before", async () => {
    findOne.mockResolvedValue(listingWithVersions());
    chargeAndClaimReEdit.mockResolvedValue({ newBalance: 9, chargeId: "c1" });
    enqueueReEdit.mockResolvedValue("job1");

    const res = await caller().reEditImage({ listingObjectId: "l1", generatedImageId: String(CUR), newPrompt: "brighter" });

    expect(res).toMatchObject({ success: true, jobId: "job1", creditsRemaining: 9 });
    expect(chargeAndClaimReEdit).toHaveBeenCalledWith(expect.objectContaining({ generatedImageId: String(CUR), credits: 1 }));
  });

  it("treats images without an isLatest flag (old listings) as current", async () => {
    const legacyId = new Types.ObjectId();
    findOne.mockResolvedValue(listingWithVersions({ generatedImages: [{ _id: legacyId, variationType: "studio_white" }] }));
    chargeAndClaimReEdit.mockResolvedValue({ newBalance: 9, chargeId: "c1" });
    enqueueReEdit.mockResolvedValue("job1");

    await expect(
      caller().reEditImage({ listingObjectId: "l1", generatedImageId: String(legacyId), newPrompt: "x" })
    ).resolves.toMatchObject({ success: true });
  });
});
