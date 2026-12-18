import { describe, it, expect } from "vitest";
import { parseWhatsAppMarkup } from "./whatsapp-markup";

describe("parseWhatsAppMarkup", () => {
  it("styles the price line the way WhatsApp shows it", () => {
    expect(parseWhatsAppMarkup("💰 *Price:* ₹1,599 ~₹2,999~ (46% OFF)")).toEqual([
      { text: "💰 " },
      { text: "Price:", bold: true },
      { text: " ₹1,599 " },
      { text: "₹2,999", strike: true },
      { text: " (46% OFF)" },
    ]);
  });

  it("leaves plain text and multi-line captions intact", () => {
    const text = "Trolley Bag\nFront zip pocket";
    expect(parseWhatsAppMarkup(text)).toEqual([{ text }]);
  });

  it("supports italics and never shows raw markers", () => {
    const segs = parseWhatsAppMarkup("_new_ *hot* ~old~");
    expect(segs.map((s) => s.text).join("")).toBe("new hot old");
    expect(segs.find((s) => s.text === "new")?.italic).toBe(true);
  });

  it("does not treat a lone or line-spanning marker as formatting", () => {
    expect(parseWhatsAppMarkup("5 * 3 = 15")).toEqual([{ text: "5 * 3 = 15" }]);
    expect(parseWhatsAppMarkup("*a\nb*")).toEqual([{ text: "*a\nb*" }]);
  });

  it("joining the segments loses only the markers", () => {
    const raw = "💰 *कीमत:* ₹1,599 ~₹2,999~ (46% छूट)";
    expect(parseWhatsAppMarkup(raw).map((s) => s.text).join("")).toBe(raw.replace(/[*~]/g, ""));
  });
});
