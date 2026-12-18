import { describe, it, expect, vi, beforeEach } from "vitest";

const create = vi.fn();
const find = vi.fn();
const getPresignedUploadUrl = vi.fn();

vi.mock("@repo/database", () => ({
  ListingObject: {
    findOneAndUpdate: vi.fn(),
    findOneAndDelete: vi.fn(),
    findById: vi.fn(),
    find: (...a: unknown[]) => find(...a),
    create: (...a: unknown[]) => create(...a),
  },
}));

vi.mock("@repo/services", () => ({
  getPresignedUploadUrl: (...a: unknown[]) => getPresignedUploadUrl(...a),
  getPresignedDownloadUrl: vi.fn(async (key: string) => `https://signed/${key}`),
  deleteObjectFromR2: vi.fn(),
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, limit: 100, remaining: 99, resetInSeconds: 0 }),
  captureServerException: vi.fn(),
}));

import { uploadRouter, safeExtension, isOwnUploadKey } from "../server/routes/upload/route";

const USER = "665f1f77bcf86cd799439011";

function caller(userId = USER) {
  return uploadRouter.createCaller({ clerkUserId: "c", user: { _id: userId }, auth: null } as any);
}

describe("safeExtension", () => {
  it.each([
    ["kurti.JPG", "jpg"],
    ["photo.jpeg", "jpeg"],
    ["IMG_0001.HEIC", "heic"],
    ["a.b.webp", "webp"],
    ["noext", "jpg"],
    ["virus.exe", "jpg"],
    ["a./../../other/x", "jpg"],
    ["x.jpg/../../y", "jpg"],
    ["evil.jpg\\..\\x", "jpg"],
    ["", "jpg"],
  ])("%s -> %s", (name, ext) => {
    expect(safeExtension(name)).toBe(ext);
  });
});

describe("isOwnUploadKey", () => {
  it("accepts a plain file directly in the user's folder", () => {
    expect(isOwnUploadKey(`uploads/${USER}/1733000000000-abc123.jpg`, USER)).toBe(true);
  });

  it.each([
    [`uploads/${USER}/../other/photo.jpg`],
    [`uploads/${USER}/sub/photo.jpg`],
    [`uploads/${USER}/..photo.jpg`],
    [`uploads/${USER}/a..b.jpg`],
    [`uploads/${USER}/photo.jpg\\..\\x`],
    [`uploads/${USER}/`],
    [`uploads/${USER}//photo.jpg`],
    [`uploads/${USER}/.hidden.jpg`],
    [`uploads/other/photo.jpg`],
    [`generated/${USER}/photo.jpg`],
    [`uploads/${USER}x/photo.jpg`],
  ])("rejects %s", (key) => {
    expect(isOwnUploadKey(key, USER)).toBe(false);
  });
});

describe("upload key round trip", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    find.mockResolvedValue([]);
    getPresignedUploadUrl.mockImplementation(async (s3Key: string) => ({ uploadUrl: "https://put", s3Key, publicUrl: "https://get" }));
    create.mockImplementation(async (doc: any) => ({ _id: "new1", ...doc }));
  });

  it("issues keys inside the user's folder even for a crafted file name", async () => {
    const res = await caller().getPresignedUrl({ fileName: "a./../../victim/x", mimeType: "image/jpeg" });
    expect(isOwnUploadKey(res.s3Key, USER)).toBe(true);
    expect(res.s3Key).toMatch(new RegExp(`^uploads/${USER}/\\d+-[a-z0-9]+\\.jpg$`));
  });

  it("a key issued by getPresignedUrl is accepted by confirmUpload", async () => {
    const issued = await caller().getPresignedUrl({ fileName: "kurti.PNG", mimeType: "image/png" });
    expect(issued.s3Key.endsWith(".png")).toBe(true);

    const res = await caller().confirmUpload({
      type: "listing_product",
      originalImages: [{ s3Key: issued.s3Key, fileName: "kurti.PNG", url: "ignored" }],
    });
    expect(res.listingObjectId).toBe("new1");
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("confirmUpload rejects a traversal key and creates nothing", async () => {
    await expect(
      caller().confirmUpload({
        type: "listing_product",
        originalImages: [{ s3Key: `uploads/${USER}/../other-user/photo.jpg`, fileName: "p.jpg", url: "x" }],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(create).not.toHaveBeenCalled();
  });
});
