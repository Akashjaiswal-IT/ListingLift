import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const userCountDocuments = vi.fn();
const userFind = vi.fn();
const userFindOneAndUpdate = vi.fn();
const userExists = vi.fn();
const listingCountDocuments = vi.fn();
const listingAggregate = vi.fn();
const paymentAggregate = vi.fn();
const ledgerCreate = vi.fn();
const getUser = vi.fn();

vi.mock("@repo/database", () => ({
  User: {
    countDocuments: (...a: unknown[]) => userCountDocuments(...a),
    find: (...a: unknown[]) => userFind(...a),
    findOneAndUpdate: (...a: unknown[]) => userFindOneAndUpdate(...a),
    exists: (...a: unknown[]) => ({ session: () => userExists(...a) }),
  },
  ListingObject: {
    countDocuments: (...a: unknown[]) => listingCountDocuments(...a),
    aggregate: (...a: unknown[]) => listingAggregate(...a),
  },
  Payment: { aggregate: (...a: unknown[]) => paymentAggregate(...a) },
  CreditLedger: { create: (...a: unknown[]) => ledgerCreate(...a) },
  runInTransaction: (fn: (s: unknown) => unknown) => fn({ session: true }),
}));

vi.mock("@repo/services", () => ({
  enqueueImageGeneration: vi.fn(),
  captureServerException: vi.fn(),
  getPresignedDownloadUrl: vi.fn(),
  getSaleSettings: vi.fn(),
  saveSaleSettings: vi.fn(),
  isSaleInEffect: vi.fn(),
  MIN_SALE_PERCENT: 1,
  MAX_SALE_PERCENT: 95,
}));

vi.mock("@clerk/express", () => ({
  clerkClient: { users: { getUser: (...a: unknown[]) => getUser(...a) } },
}));

import { adminRouter, escapeRegex } from "../server/routes/admin/route";
import { clearAdminVerificationCache } from "../server/trpc";

const ADMIN = "owner@example.com";

function clerkUser(email: string, status = "verified") {
  return { primaryEmailAddressId: "e1", emailAddresses: [{ id: "e1", emailAddress: email, verification: { status } }] };
}

function caller(user: Record<string, unknown> | null, clerkUserId: string | null = "clerk_1") {
  return adminRouter.createCaller({
    clerkUserId,
    user: user ? { _id: "admin_db_id", ...user } : null,
    auth: null,
  } as any);
}

/** A chainable stand-in for `User.find(...).select().limit().lean()`. */
function findResult(rows: unknown[]) {
  const chain: any = {};
  chain.select = () => chain;
  chain.limit = () => chain;
  chain.lean = () => Promise.resolve(rows);
  return chain;
}

beforeEach(() => {
  vi.resetAllMocks();
  clearAdminVerificationCache();
  vi.stubEnv("ADMIN_EMAIL_1", ADMIN);
  vi.stubEnv("ADMIN_EMAIL_2", "");
  getUser.mockResolvedValue(clerkUser(ADMIN));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("admin access (isAdmin middleware)", () => {
  it("is NOT_FOUND when signed out", async () => {
    await expect(caller(null, null).getStats()).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(getUser).not.toHaveBeenCalled();
  });

  it("is NOT_FOUND for a signed-in user not on the list, without calling Clerk", async () => {
    await expect(caller({ email: "someone@example.com" }).getStats()).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(getUser).not.toHaveBeenCalled();
  });

  it("ignores the DB role field", async () => {
    await expect(caller({ email: "someone@example.com", role: "admin" }).getStats()).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("is NOT_FOUND for everyone when both env vars are empty", async () => {
    vi.stubEnv("ADMIN_EMAIL_1", "");
    await expect(caller({ email: ADMIN }).getStats()).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("is NOT_FOUND when Clerk says the primary email is unverified", async () => {
    getUser.mockResolvedValue(clerkUser(ADMIN, "unverified"));
    await expect(caller({ email: ADMIN }).getStats()).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("is NOT_FOUND when Clerk's verified primary email differs from the DB email", async () => {
    getUser.mockResolvedValue(clerkUser("other@example.com"));
    await expect(caller({ email: ADMIN }).getStats()).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("fails closed when Clerk can't be reached", async () => {
    getUser.mockRejectedValue(new Error("clerk down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(caller({ email: ADMIN }).getStats()).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("admin.getStats", () => {
  it("aggregates users, paid users, total and 30-day revenue", async () => {
    userCountDocuments.mockResolvedValue(42);
    listingCountDocuments.mockResolvedValueOnce(100).mockResolvedValueOnce(80).mockResolvedValueOnce(5);
    listingAggregate.mockResolvedValue([{ _id: null, calls: 10 }]);
    paymentAggregate
      .mockResolvedValueOnce([{ _id: null, totalPaise: 1_234_500, totalCredits: 300 }]) // all captured
      .mockResolvedValueOnce([{ count: 7 }]) // distinct paying users
      .mockResolvedValueOnce([{ _id: null, totalPaise: 49_900 }]); // last 30 days

    const stats = await caller({ email: "OWNER@example.com " }).getStats();

    expect(stats).toMatchObject({
      totalUsers: 42,
      paidUsers: 7,
      totalListings: 100,
      completedListings: 80,
      failedListings: 5,
      revenueRupees: 12_345,
      revenueLast30DaysRupees: 499,
      creditsSold: 300,
    });

    const [paidPipeline] = paymentAggregate.mock.calls[1]!;
    expect(paidPipeline).toEqual([
      { $match: { status: "captured" } },
      { $group: { _id: "$userId" } },
      { $count: "count" },
    ]);
    const [recentPipeline] = paymentAggregate.mock.calls[2]!;
    const since: Date = recentPipeline[0].$match.createdAt.$gte;
    expect(recentPipeline[0].$match.status).toBe("captured");
    expect(Math.abs(Date.now() - 30 * 24 * 3600 * 1000 - since.getTime())).toBeLessThan(5_000);
  });

  it("returns zeros with no payments", async () => {
    userCountDocuments.mockResolvedValue(0);
    listingCountDocuments.mockResolvedValue(0);
    listingAggregate.mockResolvedValue([]);
    paymentAggregate.mockResolvedValue([]);

    const stats = await caller({ email: ADMIN }).getStats();
    expect(stats).toMatchObject({ paidUsers: 0, revenueRupees: 0, revenueLast30DaysRupees: 0 });
  });
});

describe("admin.grantCreditsByEmail", () => {
  it("grants a BONUS through the audited transaction path", async () => {
    userFind.mockReturnValue(findResult([{ _id: "u9", email: "Seller@Shop.in", fullName: "Seller" }]));
    userFindOneAndUpdate.mockResolvedValue({ _id: "u9", creditBalance: 25 });

    const res = await caller({ email: ADMIN }).grantCreditsByEmail({
      email: "  seller@shop.in ",
      amount: 20,
      reason: "Refund for bad output",
    });

    expect(res).toMatchObject({ success: true, newBalance: 25, email: "Seller@Shop.in" });
    const [filter] = userFind.mock.calls[0]!;
    expect(filter).toEqual({ email: { $regex: "^seller@shop\\.in$", $options: "i" } });
    expect(userFindOneAndUpdate).toHaveBeenCalledWith(
      { _id: "u9" },
      { $inc: { creditBalance: 20, lifetimeCreditsEarned: 20 } },
      expect.anything()
    );
    const [[entry]] = ledgerCreate.mock.calls[0]!;
    expect(entry).toMatchObject({ type: "BONUS", amount: 20, balanceAfter: 25 });
    expect(entry.description).toContain(ADMIN);
    expect(entry.description).toContain("Refund for bad output");
  });

  it("rejects zero / negative amounts and a missing reason", async () => {
    const c = caller({ email: ADMIN });
    await expect(c.grantCreditsByEmail({ email: "a@b.co", amount: 0, reason: "x" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(c.grantCreditsByEmail({ email: "a@b.co", amount: -5, reason: "x" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(c.grantCreditsByEmail({ email: "a@b.co", amount: 5, reason: "   " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(userFindOneAndUpdate).not.toHaveBeenCalled();
  });

  it("is NOT_FOUND when no user has that email", async () => {
    userFind.mockReturnValue(findResult([]));
    await expect(
      caller({ email: ADMIN }).grantCreditsByEmail({ email: "nobody@x.co", amount: 5, reason: "x" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(ledgerCreate).not.toHaveBeenCalled();
  });

  it("refuses an ambiguous match", async () => {
    userFind.mockReturnValue(findResult([{ _id: "a" }, { _id: "b" }]));
    await expect(
      caller({ email: ADMIN }).grantCreditsByEmail({ email: "dup@x.co", amount: 5, reason: "x" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("is NOT_FOUND for non-admins", async () => {
    await expect(
      caller({ email: "someone@example.com" }).grantCreditsByEmail({ email: "a@b.co", amount: 5, reason: "x" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("escapeRegex", () => {
  it("makes regex metacharacters literal", () => {
    const raw = "a.b*c+(d)|[e]^$\\?{2}";
    expect(new RegExp(`^${escapeRegex(raw)}$`).test(raw)).toBe(true);
    expect(new RegExp(escapeRegex(".*")).test("abc")).toBe(false);
  });
});
