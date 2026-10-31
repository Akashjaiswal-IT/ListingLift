import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { currentUser } from "@clerk/nextjs/server";
import { getVerifiedPrimaryEmail, isAdminEmail } from "~/lib/admin-access";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// Checked on every request: who is signed in, and the env allowlist, are runtime facts.
export const dynamic = "force-dynamic";

/**
 * /admin is invisible to everyone except ADMIN_EMAIL_1 / ADMIN_EMAIL_2: signed-out visitors and
 * other users get the normal 404 page (not a sign-in redirect, which would reveal the route).
 * Any failure (Clerk unconfigured in dev, Clerk API error) also ends in a 404: fail closed.
 * The admin tRPC procedures enforce the same allowlist independently.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let email: string | null = null;
  try {
    email = getVerifiedPrimaryEmail(await currentUser());
  } catch (err) {
    unstable_rethrow(err); // let Next's own control-flow errors through
    email = null;
  }

  if (!isAdminEmail(email)) notFound();

  return children;
}
