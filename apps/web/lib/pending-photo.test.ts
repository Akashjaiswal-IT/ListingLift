import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { savePendingPhoto, takePendingPhoto, clearPendingPhoto, PENDING_PHOTO_TTL_MS } from "./pending-photo";

function photo(name = "kurti.jpg", bytes = 2048) {
  return new File([new Uint8Array(bytes).fill(7)], name, { type: "image/jpeg" });
}

beforeEach(() => {
  // A fresh, empty browser database for every test.
  globalThis.indexedDB = new IDBFactory();
});

describe("pending photo hand-off", () => {
  it("returns the saved photo with its name, type, bytes and source", async () => {
    await savePendingPhoto(photo("kurti.jpg", 4096), "hero", 1_000);
    const got = await takePendingPhoto(61_000);
    expect(got).not.toBeNull();
    expect(got!.file.name).toBe("kurti.jpg");
    expect(got!.file.type).toBe("image/jpeg");
    expect(got!.file.size).toBe(4096);
    expect(got!.source).toBe("hero");
    expect(got!.ageSeconds).toBe(60);
  });

  it("hands the photo over only once", async () => {
    await savePendingPhoto(photo(), "hero");
    expect(await takePendingPhoto()).not.toBeNull();
    expect(await takePendingPhoto()).toBeNull();
  });

  it("ignores and deletes a photo older than 24 hours", async () => {
    await savePendingPhoto(photo(), "checker", 0);
    expect(await takePendingPhoto(PENDING_PHOTO_TTL_MS + 1)).toBeNull();
    // It was deleted, not just skipped.
    expect(await takePendingPhoto(1)).toBeNull();
  });

  it("keeps a photo that is just under 24 hours old", async () => {
    await savePendingPhoto(photo(), "hero", 0);
    expect(await takePendingPhoto(PENDING_PHOTO_TTL_MS - 1000)).not.toBeNull();
  });

  it("a newer pick replaces the older one", async () => {
    await savePendingPhoto(photo("first.jpg"), "hero");
    await savePendingPhoto(photo("second.jpg"), "checker");
    const got = await takePendingPhoto();
    expect(got!.file.name).toBe("second.jpg");
    expect(got!.source).toBe("checker");
  });

  it("clearPendingPhoto removes it", async () => {
    await savePendingPhoto(photo(), "hero");
    await clearPendingPhoto();
    expect(await takePendingPhoto()).toBeNull();
  });

  it("returns null (never throws) when nothing is stored", async () => {
    expect(await takePendingPhoto()).toBeNull();
  });

  it("save throws and take/clear stay quiet when storage is unavailable", async () => {
    const original = globalThis.indexedDB;
    vi.stubGlobal("indexedDB", undefined);
    try {
      await expect(savePendingPhoto(photo(), "hero")).rejects.toThrow();
      await expect(takePendingPhoto()).resolves.toBeNull();
      await expect(clearPendingPhoto()).resolves.toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
      globalThis.indexedDB = original;
    }
  });
});
