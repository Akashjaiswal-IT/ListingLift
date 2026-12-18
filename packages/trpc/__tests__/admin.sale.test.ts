import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const getSaleSettings = vi.fn();
const saveSaleSettings = vi.fn();
const getUser = vi.fn();

vi.mock("@repo/database", () => ({
  User: {},
  ListingObject: {},
  Payment: {},
  CreditLedger: {},
  runInTransaction: vi.fn(),
}));

vi.mock("@repo/services", async () => {
  const discount = await vi.importActual<typeof import("../../services/discount.service")>(
    "../../services/discount.service"
  );
  return {
    enqueueImageGeneration: vi.fn(),
    captureServerException: vi.fn(),
    getSaleSettings: (...a: unknown[]) => getSaleSettings(...a),
    saveSaleSettings: (...a: unknown[]) => saveSaleSettings(...a),
    isSaleInEffect: discount.isSaleInEffect,
    MIN_SALE_PERCENT: 1,
    MAX_SALE_PERCENT: 95,
  };
});

vi.mock("@clerk/express", () => ({
  clerkClient: { users: { getUser: (...a: unknown[]) => getUser(...a) } },
}));

import { adminRouter } from "../server/routes/admin/route";
import { clearAdminVerificationCache } from "../server/trpc";

const ADMIN = "owner@example.com";

function clerkUser(email: string) {
  return { primaryEmailAddressId: "e1", emailAddresses: [{ id: "e1", emailAddress: email, verification: { status: "verified" } }] };
}

function caller(email = ADMIN) {
  return adminRouter.createCaller({
    clerkUserId: "clerk_1",
    user: { _id: "db_id", email },
    auth: null,
  } as any);
}

beforeEach(() => {
  vi.resetAllMocks();
  clearAdminVerificationCache();
  vi.stubEnv("ADMIN_EMAIL_1", ADMIN);
  vi.stubEnv("ADMIN_EMAIL_2", "");
  getUser.mockResolvedValue(clerkUser(ADMIN));
});

afterEach(() => vi.unstubAllEnvs());

describe("admin sale", () => {
  it("refuses a non-admin and leaves the sale unchanged", async () => {
    getUser.mockResolvedValue(clerkUser("someone@example.com"));
    await expect(caller("someone@example.com").setSale({ percent: 20, enabled: true })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(saveSaleSettings).not.toHaveBeenCalled();
  });

  it("saves a valid sale with the admin's email and reports it in effect", async () => {
    getSaleSettings.mockResolvedValue({ percent: 20, enabled: true });
    const res = await caller().setSale({ percent: 20, enabled: true });
    expect(saveSaleSettings).toHaveBeenCalledWith(expect.objectContaining({ percent: 20, enabled: true, updatedBy: ADMIN }));
    expect(res).toEqual({ sale: { percent: 20, enabled: true }, inEffect: true });
  });

  it("reports a future sale as not in effect", async () => {
    const startsAt = new Date(Date.now() + 3600_000);
    getSaleSettings.mockResolvedValue({ percent: 20, enabled: true, startsAt });
    expect((await caller().getSale()).inEffect).toBe(false);
  });

  it.each([0, 96, 12.5, -5])("rejects %s%% with the allowed range", async (percent) => {
    await expect(caller().setSale({ percent, enabled: true })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(saveSaleSettings).not.toHaveBeenCalled();
  });

  it("rejects an end time that is not after the start time", async () => {
    const t = new Date("2026-12-25T00:00:00Z");
    await expect(caller().setSale({ percent: 10, enabled: true, startsAt: t, endsAt: t })).rejects.toThrow(
      /end time must be after/
    );
    expect(saveSaleSettings).not.toHaveBeenCalled();
  });

  it("returns null when no sale was ever set", async () => {
    getSaleSettings.mockResolvedValue(null);
    expect(await caller().getSale()).toEqual({ sale: null, inEffect: false });
  });
});
