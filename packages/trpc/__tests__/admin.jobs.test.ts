import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const findById = vi.fn();
const find = vi.fn();
const countDocuments = vi.fn();
const updateOne = vi.fn();
const save = vi.fn();
const sign = vi.fn();
const getUser = vi.fn();

vi.mock("@repo/database", () => ({
  User: {},
  Payment: {},
  CreditLedger: {},
  runInTransaction: vi.fn(),
  ListingObject: {
    findById: (...a: unknown[]) => ({ populate: () => ({ lean: () => findById(...a) }) }),
    find: (...a: unknown[]) => {
      const chain: any = {};
      chain.populate = () => chain;
      chain.sort = () => chain;
      chain.skip = () => chain;
      chain.limit = () => chain;
      chain.lean = () => find(...a);
      return chain;
    },
    countDocuments: (...a: unknown[]) => countDocuments(...a),
    updateOne: (...a: unknown[]) => updateOne(...a),
  },
}));

vi.mock("@repo/services", () => ({
  enqueueImageGeneration: vi.fn(),
  captureServerException: vi.fn(),
  getPresignedDownloadUrl: (...a: unknown[]) => sign(...a),
  getSaleSettings: vi.fn(),
  saveSaleSettings: vi.fn(),
  isSaleInEffect: vi.fn(),
  MIN_SALE_PERCENT: 1,
  MAX_SALE_PERCENT: 95,
}));

vi.mock("@clerk/express", () => ({
  clerkClient: { users: { getUser: (...a: unknown[]) => getUser(...a) } },
}));

import { adminRouter } from "../server/routes/admin/route";
import { clearAdminVerificationCache } from "../server/trpc";

const ADMIN = "owner@example.com";
const LISTING_ID = "665f1f77bcf86cd799439011";

function clerkUser(email: string) {
  return { primaryEmailAddressId: "e1", emailAddresses: [{ id: "e1", emailAddress: email, verification: { status: "verified" } }] };
}
const caller = (email = ADMIN) =>
  adminRouter.createCaller({ clerkUserId: "clerk_1", user: { _id: "db", email }, auth: null } as any);

/** A job made months ago: its stored links are long expired. */
function oldJob() {
  return {
    _id: LISTING_ID,
    userId: { fullName: "Asha", email: "asha@example.com", storeName: "Asha Bags" },
    userTitle: "Trolley bag",
    type: "listing_kit",
    category: "general",
    status: "completed",
    creditsCharged: 7,
    createdAt: new Date("2026-09-01"),
    originalImages: [{ fileName: "front.jpg", s3Key: "uploads/u/front.jpg", url: "https://expired/front" }],
    generatedImages: [
      { _id: "a1", s3Key: "gen/u/white-v1.jpg", url: "https://expired/w1", variationType: "studio_white", isLatest: false, replacedBy: "a2", fidelityStatus: "issues", fidelityIssues: ["logo changed"] },
      { _id: "a2", s3Key: "gen/u/white-v2.jpg", url: "https://expired/w2", variationType: "studio_white", isLatest: true, fidelityStatus: "verified" },
    ],
    whatsappCard: { s3Key: "cards/u/wa.jpg", url: "https://expired/wa" },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  clearAdminVerificationCache();
  vi.stubEnv("ADMIN_EMAIL_1", ADMIN);
  vi.stubEnv("ADMIN_EMAIL_2", "");
  getUser.mockResolvedValue(clerkUser(ADMIN));
  sign.mockImplementation(async (key: string) => `https://signed/${key}`);
});
afterEach(() => vi.unstubAllEnvs());

describe("admin.getJobDetail", () => {
  it("refuses a non-admin and returns no links", async () => {
    getUser.mockResolvedValue(clerkUser("seller@example.com"));
    await expect(caller("seller@example.com").getJobDetail({ listingObjectId: LISTING_ID })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(findById).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("re-signs every image of an old job for 1 hour, including replaced versions and cards", async () => {
    findById.mockResolvedValue(oldJob());
    const res = await caller().getJobDetail({ listingObjectId: LISTING_ID });

    expect(res.originals).toEqual([{ fileName: "front.jpg", url: "https://signed/uploads/u/front.jpg" }]);
    expect(res.generated.map((g) => [g.url, g.isLatest, g.replacedBy])).toEqual([
      ["https://signed/gen/u/white-v1.jpg", false, "a2"],
      ["https://signed/gen/u/white-v2.jpg", true, null],
    ]);
    expect(res.generated[0]!.fidelityIssues).toEqual(["logo changed"]);
    expect(res.cards).toEqual([{ kind: "whatsappCard", label: "WhatsApp card", url: "https://signed/cards/u/wa.jpg" }]);
    expect(res.seller).toEqual({ fullName: "Asha", email: "asha@example.com", storeName: "Asha Bags" });
    for (const call of sign.mock.calls) expect(call[1]).toBe(3600);
  });

  it("never writes anything back to the listing", async () => {
    findById.mockResolvedValue(oldJob());
    await caller().getJobDetail({ listingObjectId: LISTING_ID });
    expect(updateOne).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it("is NOT_FOUND for an unknown listing", async () => {
    findById.mockResolvedValue(null);
    await expect(caller().getJobDetail({ listingObjectId: LISTING_ID })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("returns a null link instead of failing when signing a file fails", async () => {
    findById.mockResolvedValue(oldJob());
    sign.mockImplementation(async (key: string) => {
      if (key.includes("front")) throw new Error("boom");
      return `https://signed/${key}`;
    });
    const res = await caller().getJobDetail({ listingObjectId: LISTING_ID });
    expect(res.originals[0]!.url).toBeNull();
    expect(res.generated[1]!.url).toBe("https://signed/gen/u/white-v2.jpg");
  });
});

describe("admin.getJobs thumbnails", () => {
  it("adds the first original and first current result, and a null result for a failed job", async () => {
    const failed = { ...oldJob(), _id: "f1", status: "failed", generatedImages: [] };
    find.mockResolvedValue([oldJob(), failed]);
    countDocuments.mockResolvedValue(2);

    const res = await caller().getJobs({ page: 1, limit: 20 });
    expect(res.jobs[0]).toMatchObject({
      originalThumbUrl: "https://signed/uploads/u/front.jpg",
      resultThumbUrl: "https://signed/gen/u/white-v2.jpg",
    });
    expect(res.jobs[1]).toMatchObject({ originalThumbUrl: "https://signed/uploads/u/front.jpg", resultThumbUrl: null });
    expect(res.jobs[0]).not.toHaveProperty("generatedImages");
  });
});
