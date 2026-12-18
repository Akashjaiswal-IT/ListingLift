import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { IDBFactory } from "fake-indexeddb";

const trackEvent = vi.fn();
vi.mock("./analytics", () => ({ trackEvent: (...a: unknown[]) => trackEvent(...a) }));

import { startPhotoHandoff, MAX_UPLOAD_BYTES, HANDOFF_GENERATOR_PATH } from "./photo-handoff";
import { takePendingPhoto } from "./pending-photo";

const jpeg = (size = 1024, name = "bag.jpg") => new File([new Uint8Array(size)], name, { type: "image/jpeg" });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  trackEvent.mockClear();
});

describe("startPhotoHandoff", () => {
  it("signed out: keeps the photo on the device and sends the visitor through sign-up", async () => {
    const res = await startPhotoHandoff(jpeg(), "hero", false);
    expect(res).toEqual({ ok: true, stored: true, href: "/signup?redirect_url=%2Fapp%2Fgenerate%3Fhandoff%3D1" });
    const pending = await takePendingPhoto();
    expect(pending?.file.name).toBe("bag.jpg");
    expect(pending?.source).toBe("hero");
    expect(trackEvent).toHaveBeenCalledWith("handoff_photo_selected", { source: "hero", stored: true, signedIn: false });
  });

  it("signed in: goes straight to the generator", async () => {
    const res = await startPhotoHandoff(jpeg(), "checker", true);
    expect(res).toMatchObject({ ok: true, href: HANDOFF_GENERATOR_PATH });
  });

  it("rejects non-images and files over 10MB without storing anything", async () => {
    const pdf = new File(["x"], "invoice.pdf", { type: "application/pdf" });
    expect(await startPhotoHandoff(pdf, "hero", false)).toEqual({ ok: false, reason: "invalid" });
    expect(await startPhotoHandoff(jpeg(MAX_UPLOAD_BYTES + 1), "hero", false)).toEqual({ ok: false, reason: "invalid" });
    expect(await takePendingPhoto()).toBeNull();
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("still continues (stored: false) when on-device storage is unavailable", async () => {
    vi.stubGlobal("indexedDB", undefined);
    try {
      const res = await startPhotoHandoff(jpeg(), "hero", false);
      expect(res).toMatchObject({ ok: true, stored: false });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
