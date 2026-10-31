import { describe, it, expect } from "vitest";
import * as web from "./admin-access";
// The API's copy. Both must behave identically (the web layout and tRPC enforce the same list).
import * as api from "../../../packages/trpc/server/admin-access";

const ENVS: Record<string, string | undefined>[] = [
  {},
  { ADMIN_EMAIL_1: "", ADMIN_EMAIL_2: "" },
  { ADMIN_EMAIL_1: "   ", ADMIN_EMAIL_2: undefined },
  { ADMIN_EMAIL_1: "Owner@Example.com" },
  { ADMIN_EMAIL_2: "  second@example.com  " },
  { ADMIN_EMAIL_1: "owner@example.com", ADMIN_EMAIL_2: "SECOND@example.com" },
];

const EMAILS = [
  null,
  undefined,
  "",
  "   ",
  "owner@example.com",
  " OWNER@EXAMPLE.COM ",
  "second@example.com",
  "someone@example.com",
  "owner@example.com.evil.io",
];

describe("web admin allowlist", () => {
  it("fails closed when both vars are empty", () => {
    expect(web.isAdminEmail("owner@example.com", {})).toBe(false);
    expect(web.isAdminEmail("owner@example.com", { ADMIN_EMAIL_1: "", ADMIN_EMAIL_2: "" })).toBe(false);
    expect(web.isAdminEmail("", { ADMIN_EMAIL_1: "" })).toBe(false);
  });

  it("is case- and whitespace-insensitive", () => {
    expect(web.isAdminEmail(" OWNER@example.COM ", { ADMIN_EMAIL_1: "owner@example.com " })).toBe(true);
  });

  it("only trusts a verified primary email", () => {
    const addr = { id: "e1", emailAddress: "owner@example.com", verification: { status: "verified" } };
    expect(web.getVerifiedPrimaryEmail({ primaryEmailAddressId: "e1", emailAddresses: [addr] })).toBe(
      "owner@example.com"
    );
    expect(
      web.getVerifiedPrimaryEmail({
        primaryEmailAddressId: "e1",
        emailAddresses: [{ ...addr, verification: { status: "unverified" } }],
      })
    ).toBeNull();
    expect(web.getVerifiedPrimaryEmail({ primaryEmailAddressId: "e1", emailAddresses: [] })).toBeNull();
    expect(web.getVerifiedPrimaryEmail(null)).toBeNull();
  });
});

describe("web and API copies behave identically", () => {
  it("isAdminEmail and getAdminEmails match for every env x email", () => {
    for (const env of ENVS) {
      expect(web.getAdminEmails(env)).toEqual(api.getAdminEmails(env));
      for (const email of EMAILS) {
        expect(web.isAdminEmail(email, env)).toBe(api.isAdminEmail(email, env));
      }
    }
  });

  it("getVerifiedPrimaryEmail matches", () => {
    const users = [
      null,
      undefined,
      {},
      { primaryEmailAddressId: "e1", emailAddresses: [{ id: "e1", emailAddress: "a@b.co", verification: { status: "verified" } }] },
      { primaryEmailAddressId: "e1", emailAddresses: [{ id: "e1", emailAddress: "a@b.co", verification: null }] },
      { primaryEmailAddressId: "e2", emailAddresses: [{ id: "e1", emailAddress: "a@b.co", verification: { status: "verified" } }] },
    ];
    for (const u of users) {
      expect(web.getVerifiedPrimaryEmail(u)).toBe(api.getVerifiedPrimaryEmail(u));
    }
  });
});
