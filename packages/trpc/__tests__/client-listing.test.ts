import { describe, expect, it } from "vitest";
import { listingErrorCode, toClientListing } from "../server/client-listing";

describe("listingErrorCode", () => {
  it("returns the stored code", () => {
    expect(listingErrorCode({ status: "failed", errorCode: "busy" })).toBe("busy");
  });
  it("falls back to generation_failed for an old failed listing without a code", () => {
    expect(listingErrorCode({ status: "failed" })).toBe("generation_failed");
  });
  it("is null for a listing that has not failed", () => {
    expect(listingErrorCode({ status: "completed" })).toBeNull();
    expect(listingErrorCode({ status: "processing" })).toBeNull();
  });
});

describe("toClientListing", () => {
  it("strips raw error text and fills errorCode", () => {
    const listing = {
      _id: "L1",
      status: "failed",
      userTitle: "Bag",
      errorMessage: "Gemini produced 1 of 2 studio images: 429 …",
      reEditStatus: { status: "failed", errorMessage: "sharp: Input buffer contains unsupported image format" },
    };
    const out = toClientListing(listing);
    expect(out).toBe(listing);
    expect(out.errorMessage).toBeUndefined();
    expect(out.reEditStatus.errorMessage).toBeUndefined();
    expect(out.reEditStatus.status).toBe("failed");
    expect((out as { errorCode?: string }).errorCode).toBe("generation_failed");
    expect(out.userTitle).toBe("Bag");
    expect(JSON.stringify(out)).not.toContain("429");
  });

  it("keeps a stored code and leaves healthy listings alone", () => {
    const failed = toClientListing({ status: "failed", errorCode: "photo_unreadable" as const });
    expect(failed.errorCode).toBe("photo_unreadable");
    const ok = toClientListing({ status: "completed" } as { status: string; errorCode?: "busy" });
    expect(ok.errorCode).toBeUndefined();
  });
});
