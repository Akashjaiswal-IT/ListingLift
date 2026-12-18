import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { createMock, trackMock } = vi.hoisted(() => ({ createMock: vi.fn(), trackMock: vi.fn() }));

vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create: createMock } };
  },
}));
vi.mock("../ai/ai-observability", () => ({ trackAIGeneration: trackMock }));

import { generateListingText, LISTING_TEXT_MODEL, FREE_WRITER_MODEL } from "../ai/openai.service";

const params = { userTitle: "Cotton kurti", userDescription: "pure cotton, M-XXL", originalImageUrls: [] };
const reply = JSON.stringify({
  seoTitle: "Cotton Kurti for Women",
  seoDescription: "Pure cotton kurti in sizes M to XXL.",
  keyFeatures: ["Pure cotton", "Sizes M-XXL"],
  keywords: ["cotton kurti"],
});

describe("generateListingText model option (same harness, cheaper model)", () => {
  const savedKey = process.env.OPENAI_API_KEY;
  beforeEach(() => {
    createMock.mockReset();
    trackMock.mockReset();
    process.env.OPENAI_API_KEY = "sk-test-key";
    createMock.mockResolvedValue({ choices: [{ message: { content: reply } }], usage: {} });
  });
  afterEach(() => {
    process.env.OPENAI_API_KEY = savedKey;
  });

  it("paid copy keeps gpt-4.1-mini by default", async () => {
    await generateListingText(params);
    expect(LISTING_TEXT_MODEL).toBe("gpt-4.1-mini");
    expect(createMock.mock.calls[0]![0].model).toBe("gpt-4.1-mini");
    expect(trackMock.mock.calls[0]![0].model).toBe("gpt-4.1-mini");
  });

  it("the free writer's model reaches the API call and tracking; prompts are identical", async () => {
    await generateListingText(params);
    await generateListingText(params, { model: FREE_WRITER_MODEL });
    const [paid, free] = createMock.mock.calls.map((c) => c[0]);
    expect(free.model).toBe(FREE_WRITER_MODEL);
    expect(trackMock.mock.calls[1]![0].model).toBe(FREE_WRITER_MODEL);
    // Same harness: same messages and JSON mode, only the model differs.
    expect(free.messages).toEqual(paid.messages);
    expect(free.response_format).toEqual(paid.response_format);
  });

  it("output still goes through the same sanitizer", async () => {
    const out = await generateListingText(params, { model: FREE_WRITER_MODEL });
    expect(out.seoTitle).toBe("Cotton Kurti for Women");
    expect(out.keyFeatures.length).toBeGreaterThan(0);
  });
});
