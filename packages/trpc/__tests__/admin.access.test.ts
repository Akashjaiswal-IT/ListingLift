import { describe, it, expect } from "vitest";
import { getAdminEmails, getVerifiedPrimaryEmail, isAdminEmail } from "../server/admin-access";

const env = { ADMIN_EMAIL_1: "Owner@Example.com", ADMIN_EMAIL_2: "  second@example.com  " };

describe("admin allowlist", () => {
  it("fails closed: nobody is admin when both vars are empty or missing", () => {
    expect(isAdminEmail("owner@example.com", {})).toBe(false);
    expect(isAdminEmail("owner@example.com", { ADMIN_EMAIL_1: "", ADMIN_EMAIL_2: "   " })).toBe(false);
    expect(getAdminEmails({ ADMIN_EMAIL_1: "", ADMIN_EMAIL_2: "   " })).toEqual([]);
  });

  it("an empty / missing email never matches, even if a var is empty", () => {
    expect(isAdminEmail("", { ADMIN_EMAIL_1: "" })).toBe(false);
    expect(isAdminEmail(null, env)).toBe(false);
    expect(isAdminEmail(undefined, env)).toBe(false);
    expect(isAdminEmail("   ", env)).toBe(false);
  });

  it("matches either var, case-insensitively and ignoring surrounding whitespace", () => {
    expect(isAdminEmail("owner@example.com", env)).toBe(true);
    expect(isAdminEmail("  OWNER@EXAMPLE.COM ", env)).toBe(true);
    expect(isAdminEmail("Second@Example.com", env)).toBe(true);
    expect(getAdminEmails(env)).toEqual(["owner@example.com", "second@example.com"]);
  });

  it("works with only one var set", () => {
    expect(isAdminEmail("second@example.com", { ADMIN_EMAIL_2: "second@example.com" })).toBe(true);
  });

  it("rejects other and look-alike emails", () => {
    expect(isAdminEmail("someone@example.com", env)).toBe(false);
    expect(isAdminEmail("owner@example.com.evil.io", env)).toBe(false);
    expect(isAdminEmail("xowner@example.com", env)).toBe(false);
  });
});

describe("getVerifiedPrimaryEmail", () => {
  const verified = { id: "e1", emailAddress: "owner@example.com", verification: { status: "verified" } };

  it("returns the primary email when it is verified", () => {
    expect(getVerifiedPrimaryEmail({ primaryEmailAddressId: "e1", emailAddresses: [verified] })).toBe(
      "owner@example.com"
    );
  });

  it("returns null when the primary email is unverified or has no verification", () => {
    expect(
      getVerifiedPrimaryEmail({
        primaryEmailAddressId: "e1",
        emailAddresses: [{ ...verified, verification: { status: "unverified" } }],
      })
    ).toBeNull();
    expect(
      getVerifiedPrimaryEmail({ primaryEmailAddressId: "e1", emailAddresses: [{ id: "e1", emailAddress: "a@b.co" }] })
    ).toBeNull();
  });

  it("ignores a verified NON-primary email", () => {
    expect(
      getVerifiedPrimaryEmail({
        primaryEmailAddressId: "e2",
        emailAddresses: [verified, { id: "e2", emailAddress: "x@y.co", verification: { status: "unverified" } }],
      })
    ).toBeNull();
  });

  it("returns null with no user, no primary id or no addresses", () => {
    expect(getVerifiedPrimaryEmail(null)).toBeNull();
    expect(getVerifiedPrimaryEmail(undefined)).toBeNull();
    expect(getVerifiedPrimaryEmail({ emailAddresses: [verified] })).toBeNull();
    expect(getVerifiedPrimaryEmail({ primaryEmailAddressId: "e1", emailAddresses: [] })).toBeNull();
  });
});
