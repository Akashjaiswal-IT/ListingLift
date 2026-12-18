import { describe, it, expect, vi, beforeEach } from "vitest";

const createOrder = vi.fn();

vi.mock("@repo/database", () => ({ Payment: {} }));
vi.mock("@repo/services", () => ({
  createOrder: (...a: unknown[]) => createOrder(...a),
  verifyPaymentSignature: vi.fn(),
  capturePaymentAndGrantCredits: vi.fn(),
  getCreditBalance: vi.fn(),
  generateReceiptPdf: vi.fn(),
  TOPUP_MIN_CREDITS: 15,
  TOPUP_MAX_CREDITS: 2000,
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, limit: 100, remaining: 99, resetInSeconds: 0 }),
  captureServerException: vi.fn(),
}));

import { paymentsRouter } from "../server/routes/payments/route";
import { LEGAL_POLICY_VERSION } from "../legal";

const USER = "665f1f77bcf86cd799439011";
const caller = () => paymentsRouter.createCaller({ clerkUserId: "c", user: { _id: USER }, auth: null } as any);

describe("payments.createOrder", () => {
  beforeEach(() => {
    createOrder.mockReset();
    createOrder.mockResolvedValue({ razorpayOrderId: "order_1", amountPaise: 10900, currency: "INR", packId: "mini", credits: 5 });
  });

  it("accepts the new 5-credit mini pack and passes it to the service", async () => {
    const order = await caller().createOrder({ packId: "mini", legalPolicyVersion: LEGAL_POLICY_VERSION });
    expect(order.amountPaise).toBe(10900);
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ packId: "mini", userId: USER }));
  });

  it("rejects an unknown pack id before reaching the service", async () => {
    await expect(
      caller().createOrder({ packId: "gold" as any, legalPolicyVersion: LEGAL_POLICY_VERSION }),
    ).rejects.toThrow();
    expect(createOrder).not.toHaveBeenCalled();
  });

  it("records the current legal policy version on the order", async () => {
    await caller().createOrder({ packId: "standard", legalPolicyVersion: LEGAL_POLICY_VERSION });
    expect(LEGAL_POLICY_VERSION).toBe("2026-12-18");
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ legalPolicyVersion: "2026-12-18" }));
  });

  it("asks a tab with the old policy version to refresh, without creating an order", async () => {
    await expect(
      caller().createOrder({ packId: "standard", legalPolicyVersion: "2026-10-24" }),
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringMatching(/refresh the page/) });
    expect(createOrder).not.toHaveBeenCalled();
  });
});
