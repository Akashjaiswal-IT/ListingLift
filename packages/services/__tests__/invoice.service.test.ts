import { describe, it, expect, vi } from "vitest";

vi.mock("razorpay", () => ({ default: class {} }));
vi.mock("@repo/database", () => ({ Payment: {}, SaleOffer: {}, SALE_OFFER_KEY: "site" }));

import { receiptLines, generateReceiptPdf, type ReceiptPaymentInput } from "../invoice.service";

const base: ReceiptPaymentInput = {
  receiptNumber: "RCPT-2026-ABCDEF12",
  date: new Date("2026-12-20T10:00:00Z"),
  razorpayOrderId: "order_1",
  razorpayPaymentId: "pay_1",
  packId: "standard",
  creditsPurchased: 100,
  amountPaise: 174900,
  currency: "INR",
};

describe("receiptLines", () => {
  it("shows one line and the total for a payment with no sale (old payments unchanged)", () => {
    expect(receiptLines(base)).toEqual({
      items: [{ label: "STANDARD pack (100 credits)", qty: 100, amount: "INR 1749.00" }],
      total: "INR 1749.00",
    });
  });

  it("an old ₹2,499 payment still shows ₹2,499", () => {
    expect(receiptLines({ ...base, amountPaise: 249900 }).total).toBe("INR 2499.00");
  });

  it("shows the list price, the sale discount and the amount paid during a 20% sale", () => {
    expect(
      receiptLines({ ...base, amountPaise: 139900, listAmountPaise: 174900, discountPercent: 20, discountPaise: 35000 }),
    ).toEqual({
      items: [
        { label: "STANDARD pack (100 credits)", qty: 100, amount: "INR 1749.00" },
        { label: "Sale discount (20%)", amount: "-INR 350.00" },
      ],
      total: "INR 1399.00",
    });
  });
});

describe("generateReceiptPdf", () => {
  it("renders a PDF for a discounted and an undiscounted payment", async () => {
    for (const p of [base, { ...base, amountPaise: 139900, listAmountPaise: 174900, discountPercent: 20, discountPaise: 35000 }]) {
      const pdf = await generateReceiptPdf(p, { name: "Asha", email: "asha@example.com" });
      expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    }
  });
});
