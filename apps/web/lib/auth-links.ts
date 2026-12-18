/**
 * Sign-up link that brings the new user back to `next` once their account exists.
 *
 * Clerk's <SignUp> honours a `redirect_url` query parameter ahead of its `fallbackRedirectUrl`
 * (the dashboard), and carries it over if the visitor switches to "Sign in" instead. Only
 * same-site paths are accepted, so a crafted link can't send people to another website.
 */
export function signUpThen(next: string): string {
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/app/dashboard";
  return `/signup?redirect_url=${encodeURIComponent(safeNext)}`;
}

/** Where a "start with this" link should go: straight there when signed in, via sign-up otherwise. */
export function appLink(path: string, isSignedIn: boolean | undefined): string {
  return isSignedIn ? path : signUpThen(path);
}
