/**
 * Admin allowlist. Only the emails in ADMIN_EMAIL_1 / ADMIN_EMAIL_2 are admins.
 * The DB `role` field is NOT trusted for access. Both vars empty = nobody is admin (fail closed).
 *
 * apps/web/lib/admin-access.ts is an identical copy (the web app can't import this package's
 * server code without dragging server deps along); a test in each package pins the behaviour.
 */
type AdminEnv = Record<string, string | undefined>;

function normalizeEmail(email: string | null | undefined): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function getAdminEmails(env: AdminEnv = process.env): string[] {
  return [env.ADMIN_EMAIL_1, env.ADMIN_EMAIL_2].map(normalizeEmail).filter((e) => e.length > 0);
}

export function isAdminEmail(email: string | null | undefined, env: AdminEnv = process.env): boolean {
  const candidate = normalizeEmail(email);
  if (!candidate) return false;
  return getAdminEmails(env).includes(candidate);
}

/** The subset of a Clerk user (frontend `currentUser()` or backend `users.getUser()`) we read. */
export interface ClerkEmailSource {
  primaryEmailAddressId?: string | null;
  emailAddresses?: ReadonlyArray<{
    id: string;
    emailAddress: string;
    verification?: { status?: string | null } | null;
  }> | null;
}

/** The user's primary email, but only if Clerk has verified it; otherwise null. */
export function getVerifiedPrimaryEmail(user: ClerkEmailSource | null | undefined): string | null {
  if (!user?.primaryEmailAddressId || !user.emailAddresses) return null;
  const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
  if (!primary || primary.verification?.status !== "verified") return null;
  return primary.emailAddress || null;
}
