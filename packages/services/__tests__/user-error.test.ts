import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyGenerationError, GENERATION_ERROR_CODES } from "../errors/user-error";
import { buildGenerationErrorContext, reportGenerationError } from "../observability";

describe("classifyGenerationError", () => {
  it("maps Gemini rate limits, quota and overload to busy", () => {
    expect(classifyGenerationError(new Error("Gemini produced 1 of 2 studio images: 429 Too Many Requests"))).toBe("busy");
    expect(classifyGenerationError(new Error("RESOURCE_EXHAUSTED: quota exceeded for model"))).toBe("busy");
    expect(classifyGenerationError(new Error("The model is overloaded. Please try again later."))).toBe("busy");
    expect(classifyGenerationError(Object.assign(new Error("request failed"), { status: 429 }))).toBe("busy");
  });

  it("maps sharp decode failures to photo_unreadable", () => {
    expect(classifyGenerationError(new Error("Input buffer contains unsupported image format"))).toBe("photo_unreadable");
    expect(classifyGenerationError(new Error("VipsJpeg: Premature end of JPEG file"))).toBe("photo_unreadable");
  });

  it("maps a missing product to no_product_found", () => {
    expect(classifyGenerationError(new Error("No product found in the photo"))).toBe("no_product_found");
  });

  it("falls back to generation_failed for anything else", () => {
    expect(classifyGenerationError(new Error("Cannot read properties of undefined (reading 'url')"))).toBe("generation_failed");
    expect(classifyGenerationError("something odd")).toBe("generation_failed");
    expect(classifyGenerationError(null)).toBe("generation_failed");
    expect(classifyGenerationError(undefined)).toBe("generation_failed");
  });

  it("always returns one of the known codes", () => {
    for (const e of [new Error("x"), "429", { status: 429 }, 42]) {
      expect(GENERATION_ERROR_CODES).toContain(classifyGenerationError(e));
    }
  });
});

describe("buildGenerationErrorContext", () => {
  it("uses the Clerk id as the PostHog person and carries email, listing, stage, code and raw text", () => {
    const ctx = buildGenerationErrorContext({
      error: new Error("Gemini produced 1 of 2 studio images: 429"),
      user: { clerkId: "user_abc", email: "a@b.com" },
      listingId: "L1",
      stage: "rendering_images",
      job: "image-generation:42",
      attempt: 2,
    });
    expect(ctx).toEqual({
      distinctId: "user_abc",
      email: "a@b.com",
      listingId: "L1",
      stage: "rendering_images",
      errorCode: "busy",
      rawMessage: "Gemini produced 1 of 2 studio images: 429",
      job: "image-generation:42",
      attempt: 2,
    });
  });

  it("works without a user (falls back to the system person)", () => {
    const ctx = buildGenerationErrorContext({ error: "boom", user: null, listingId: "L2" });
    expect(ctx.distinctId).toBeUndefined();
    expect(ctx.email).toBeUndefined();
    expect(ctx.errorCode).toBe("generation_failed");
    expect(ctx.rawMessage).toBe("boom");
  });
});

describe("reportGenerationError", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("posts a $exception event with the person and properties, without throwing", () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://ph.example.com");
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    reportGenerationError({
      error: new Error("Input buffer contains unsupported image format"),
      user: { clerkId: "user_abc", email: "a@b.com" },
      listingId: "L1",
      stage: "preparing",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://ph.example.com/capture/");
    const body = JSON.parse(init.body);
    expect(body.event).toBe("$exception");
    expect(body.distinct_id).toBe("user_abc");
    expect(body.properties).toMatchObject({
      email: "a@b.com",
      listingId: "L1",
      stage: "preparing",
      errorCode: "photo_unreadable",
      rawMessage: "Input buffer contains unsupported image format",
    });
  });

  it("never throws even if fetch throws synchronously", () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
    vi.stubGlobal("fetch", () => {
      throw new Error("network down");
    });
    expect(() => reportGenerationError({ error: new Error("x"), user: null, listingId: "L3" })).not.toThrow();
  });
});
