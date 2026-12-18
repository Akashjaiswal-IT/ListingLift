import { describe, it, expect, vi, beforeEach } from "vitest";

const findOne = vi.fn();
const updateOne = vi.fn();

vi.mock("@repo/database", async () => {
  const actual = await vi.importActual<typeof import("@repo/database")>("@repo/database");
  return {
    Types: actual.Types,
    ListingObject: {
      findOne: (...args: unknown[]) => findOne(...args),
      updateOne: (...args: unknown[]) => updateOne(...args),
      find: vi.fn(),
      countDocuments: vi.fn(),
      deleteOne: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
});

const getPresignedDownloadUrl = vi.fn();
const hasPublicAssetBase = vi.fn();
const isPublicPrefix = vi.fn();
const getPublicUrlForS3Key = vi.fn();

vi.mock("@repo/services", () => ({
  deleteObjectFromR2: vi.fn(),
  generateListingText: vi.fn(),
  getPresignedDownloadUrl: (...a: unknown[]) => getPresignedDownloadUrl(...a),
  getPublicUrlForS3Key: (...a: unknown[]) => getPublicUrlForS3Key(...a),
  hasPublicAssetBase: () => hasPublicAssetBase(),
  isPublicPrefix: (...a: unknown[]) => isPublicPrefix(...a),
  generateGenericMarketplaceExcel: vi.fn(),
  uploadBufferToR2: vi.fn(),
  categoryCopyFacts: vi.fn(),
  readCategoryDetails: vi.fn(),
  captureServerException: vi.fn(),
}));

import { Types } from "@repo/database";
import { listingRouter } from "../server/routes/listing/route";

function caller() {
  return listingRouter.createCaller({ clerkUserId: "clerk_1", user: { _id: "user1" }, auth: null } as any);
}

// A signed link dated 2020 is "expired" for ensureFreshSignedUrls (older than 5 days).
const OLD = "https://r2.example/x?X-Amz-Date=20200101T000000Z&sig=1";
const FRESH = "https://r2.example/fresh?X-Amz-Date=20991231T000000Z";

function makeListing(overrides: Record<string, unknown> = {}) {
  const genId = new Types.ObjectId();
  const save = vi.fn();
  return {
    genId,
    save,
    doc: {
      _id: new Types.ObjectId(),
      status: "completed",
      aiGeneratedText: { seoTitle: "t" },
      originalImages: [{ s3Key: "uploads/user1/a.jpg", url: OLD }],
      generatedImages: [{ _id: genId, s3Key: "generated/l/studio_1.jpg", url: OLD, isLatest: true }],
      whatsappCard: { s3Key: "cards/l/wa.jpg", url: OLD },
      instagramPost: { s3Key: "cards/l/ig.jpg", url: FRESH },
      save,
      ...overrides,
    },
  };
}

describe("listing.getById link refresh", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hasPublicAssetBase.mockReturnValue(false);
    isPublicPrefix.mockReturnValue(false);
    getPresignedDownloadUrl.mockImplementation(async (key: string) => `https://signed/${key}?X-Amz-Date=20991231T000000Z`);
    updateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
  });

  it("never saves the whole document (a concurrent re-edit write can't be overwritten)", async () => {
    const { doc, save } = makeListing();
    findOne.mockResolvedValue(doc);

    await caller().getById({ id: String(doc._id) });

    expect(save).not.toHaveBeenCalled();
    for (const [, update] of updateOne.mock.calls) {
      const setKeys = Object.keys((update as any).$set ?? {});
      // Only individual url fields are written - never generatedImages / originalImages / a card object.
      for (const key of setKeys) expect(key).toMatch(/\.url$/);
      expect((update as any).$push).toBeUndefined();
    }
  });

  it("writes array links by element identity (file + id), not by position", async () => {
    const { doc, genId } = makeListing();
    findOne.mockResolvedValue(doc);

    await caller().getById({ id: String(doc._id) });

    const arrayCall = updateOne.mock.calls.find(([, , opts]) => (opts as any)?.arrayFilters);
    expect(arrayCall).toBeDefined();
    const [filter, update, opts] = arrayCall as [any, any, any];
    expect(filter).toEqual({ _id: doc._id });
    expect(update.$set).toEqual({
      "originalImages.$[o0].url": "https://signed/uploads/user1/a.jpg?X-Amz-Date=20991231T000000Z",
      "generatedImages.$[g1].url": "https://signed/generated/l/studio_1.jpg?X-Amz-Date=20991231T000000Z",
    });
    expect(opts.arrayFilters).toEqual([
      { "o0.s3Key": "uploads/user1/a.jpg" },
      { "g1._id": genId, "g1.s3Key": "generated/l/studio_1.jpg" },
    ]);
  });

  it("updates a card link only while the card still points at the same file", async () => {
    const { doc } = makeListing();
    findOne.mockResolvedValue(doc);

    await caller().getById({ id: String(doc._id) });

    expect(updateOne).toHaveBeenCalledWith(
      { _id: doc._id, "whatsappCard.s3Key": "cards/l/wa.jpg" },
      { $set: { "whatsappCard.url": "https://signed/cards/l/wa.jpg?X-Amz-Date=20991231T000000Z" } }
    );
    // The fresh Instagram card is left alone.
    expect(updateOne.mock.calls.some(([f]) => (f as any)["instagramPost.s3Key"])).toBe(false);
  });

  it("returns the refreshed links to the client", async () => {
    const { doc } = makeListing();
    findOne.mockResolvedValue(doc);

    const res: any = await caller().getById({ id: String(doc._id) });

    expect(res.originalImages[0].url).toContain("https://signed/");
    expect(res.generatedImages[0].url).toContain("https://signed/");
  });

  it("writes nothing when every link is still fresh", async () => {
    const { doc } = makeListing({
      originalImages: [{ s3Key: "uploads/user1/a.jpg", url: FRESH }],
      generatedImages: [{ _id: new Types.ObjectId(), s3Key: "generated/l/s.jpg", url: FRESH }],
      whatsappCard: { s3Key: "cards/l/wa.jpg", url: FRESH },
    });
    findOne.mockResolvedValue(doc);

    await caller().getById({ id: String(doc._id) });

    expect(updateOne).not.toHaveBeenCalled();
  });

  it("migrates generated images to permanent public links when a public host is configured", async () => {
    hasPublicAssetBase.mockReturnValue(true);
    isPublicPrefix.mockImplementation((k: string) => k.startsWith("generated/") || k.startsWith("cards/"));
    getPublicUrlForS3Key.mockImplementation((k: string) => `https://cdn/${k}`);
    const { doc } = makeListing({ whatsappCard: undefined, instagramPost: undefined });
    findOne.mockResolvedValue(doc);

    await caller().getById({ id: String(doc._id) });

    const arrayCall = updateOne.mock.calls.find(([, , opts]) => (opts as any)?.arrayFilters);
    expect((arrayCall as any)[1].$set["generatedImages.$[g1].url"]).toBe("https://cdn/generated/l/studio_1.jpg");
  });

  it("still returns the listing if storing the refreshed links fails", async () => {
    const { doc } = makeListing();
    findOne.mockResolvedValue(doc);
    updateOne.mockRejectedValue(new Error("db down"));

    await expect(caller().getById({ id: String(doc._id) })).resolves.toBeDefined();
  });
});
