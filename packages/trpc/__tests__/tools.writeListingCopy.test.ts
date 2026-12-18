import { describe, it, expect, vi, beforeEach } from "vitest";

const peekQuota = vi.fn();
const consumeQuota = vi.fn();
const generateListingText = vi.fn();

vi.mock("@repo/database", () => ({}));
vi.mock("@repo/services", async () => {
  const quota = await import("../../services/usage-quota.service");
  return {
    FREE_WRITER_MODEL: "gpt-4o-mini",
    FREE_WRITER_TIERS: quota.FREE_WRITER_TIERS,
    peekQuota: (...a: unknown[]) => peekQuota(...a),
    consumeQuota: (...a: unknown[]) => consumeQuota(...a),
    generateListingText: (...a: unknown[]) => generateListingText(...a),
    captureServerException: vi.fn(),
  };
});

import { toolsRouter, FREE_WRITER_SCOPE } from "../server/routes/tools/route";

const caller = (user: unknown = { _id: "user1" }) =>
  toolsRouter.createCaller({ clerkUserId: "c", user, auth: null } as any);

const FULL = { day: 3, week: 9, month: 27, year: 81 };
const copy = {
  seoTitle: "Cotton Kurti",
  seoDescription: "Pure cotton kurti.",
  keyFeatures: ["Pure cotton"],
  keywords: ["cotton kurti"],
  meeshoListing: { title: "paid only" },
  whatsappCaption: "paid only",
};

beforeEach(() => {
  vi.clearAllMocks();
  peekQuota.mockResolvedValue({ allowed: true, remaining: FULL });
  consumeQuota.mockResolvedValue(undefined);
  generateListingText.mockResolvedValue(copy);
});

describe("tools.writeListingCopy", () => {
  it("writes copy with the cheap model, counts one use, and returns only title/description/bullets/keywords", async () => {
    const res = await caller().writeListingCopy({ productName: "Cotton kurti", features: ["pure cotton", "M-XXL"], language: "hi" });

    expect(generateListingText).toHaveBeenCalledWith(
      { userTitle: "Cotton kurti", sellerProductFacts: ["pure cotton", "M-XXL"], originalImageUrls: [], language: "hi" },
      { model: "gpt-4o-mini" }
    );
    expect(peekQuota).toHaveBeenCalledWith(FREE_WRITER_SCOPE, "user1");
    expect(consumeQuota).toHaveBeenCalledWith(FREE_WRITER_SCOPE, "user1");
    expect(res).toEqual({
      seoTitle: "Cotton Kurti",
      seoDescription: "Pure cotton kurti.",
      keyFeatures: ["Pure cotton"],
      keywords: ["cotton kurti"],
      remaining: { day: 2, week: 8, month: 26, year: 80 },
    });
    // Paid-kit extras (captions, Meesho listing) never leak into the free tool.
    expect(res).not.toHaveProperty("whatsappCaption");
  });

  it.each([
    ["day", 3600 * 5, /today's 3 free tries.*5 hours/],
    ["week", 86400 * 3, /this week's 9 free tries.*3 days/],
    ["month", 86400 * 10, /this month's 27 free tries.*10 days/],
    ["year", 86400 * 40, /this year's 81 free tries.*40 days.*listing kit/],
  ])("refuses at the %s limit without calling the AI or counting a use", async (tier, reset, message) => {
    peekQuota.mockResolvedValue({ allowed: false, blockedBy: tier, resetInSeconds: reset, remaining: FULL });
    await expect(caller().writeListingCopy({ productName: "Kurti" })).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
      message: expect.stringMatching(message),
    });
    expect(generateListingText).not.toHaveBeenCalled();
    expect(consumeQuota).not.toHaveBeenCalled();
  });

  it("does not count a use when the AI call fails", async () => {
    generateListingText.mockRejectedValue(new Error("openai 503"));
    await expect(caller().writeListingCopy({ productName: "Kurti" })).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: expect.stringContaining("not counted"),
    });
    expect(consumeQuota).not.toHaveBeenCalled();
  });

  it("rejects invalid input before touching the quota", async () => {
    await expect(caller().writeListingCopy({ productName: " " })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      caller().writeListingCopy({ productName: "Kurti", features: ["a", "b", "c", "d", "e", "f"] })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller().writeListingCopy({ productName: "x".repeat(121) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(peekQuota).not.toHaveBeenCalled();
    expect(consumeQuota).not.toHaveBeenCalled();
  });

  it("fails closed when the counters can't be read", async () => {
    peekQuota.mockRejectedValue(new Error("redis down"));
    await expect(caller().writeListingCopy({ productName: "Kurti" })).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(generateListingText).not.toHaveBeenCalled();
  });

  it("still returns the copy if recording the use fails", async () => {
    consumeQuota.mockRejectedValue(new Error("redis blip"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(caller().writeListingCopy({ productName: "Kurti" })).resolves.toMatchObject({ seoTitle: "Cotton Kurti" });
  });

  it("is signed-in only", async () => {
    await expect(caller(null).writeListingCopy({ productName: "Kurti" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(peekQuota).not.toHaveBeenCalled();
  });
});

describe("tools.writerQuota", () => {
  it("returns the remaining tries, or null when they can't be read", async () => {
    await expect(caller().writerQuota()).resolves.toEqual({ allowed: true, remaining: FULL });
    peekQuota.mockRejectedValue(new Error("down"));
    await expect(caller().writerQuota()).resolves.toBeNull();
  });
});
