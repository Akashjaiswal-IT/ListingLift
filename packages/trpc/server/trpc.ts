import { initTRPC, TRPCError } from "@trpc/server";
import { OpenApiMeta } from "trpc-to-openapi";
import { captureServerException } from "@repo/services";
import { Context } from "./context";
import { clerkClient } from "@clerk/express";
import { getVerifiedPrimaryEmail, isAdminEmail } from "./admin-access";

export const tRPCContext = initTRPC
  .meta<OpenApiMeta>()
  .context<Context>()
  .create({
    // Central error shaping. tRPC already flattens Zod errors into `shape`; here
    // we additionally make sure that in production we never leak a raw internal
    // error message (e.g. a Mongo or OpenAI stack detail) to the client. Expected
    // errors (NOT_FOUND, PRECONDITION_FAILED, TOO_MANY_REQUESTS, …) keep their
    // helpful messages; only unexpected 500s are masked.
    errorFormatter({ shape, error }) {
      if (
        process.env.NODE_ENV === "production" &&
        error.code === "INTERNAL_SERVER_ERROR"
      ) {
        return { ...shape, message: "Something went wrong. Please try again." };
      }
      return shape;
    },
  });

export const router = tRPCContext.router;
export const middleware = tRPCContext.middleware;

// Applied to every procedure below. It logs failures once, in one place, instead
// of each route doing its own `catch (err: any)`. Unexpected 500s are also sent
// to PostHog error tracking; expected errors are only logged at debug level so
// normal control flow (a NOT_FOUND, an insufficient-credits PRECONDITION_FAILED)
// doesn't spam error logs.
const errorLogger = middleware(async ({ next, path, type }) => {
  const result = await next();
  if (!result.ok) {
    const err = result.error;
    if (err.code === "INTERNAL_SERVER_ERROR") {
      console.error(`[tRPC] ${type} ${path} failed:`, err.message, err.stack);
      captureServerException(err, { trpcPath: path, trpcType: type });
    } else {
      console.debug(`[tRPC] ${type} ${path} -> ${err.code}: ${err.message}`);
    }
  }
  return result;
});

export const publicProcedure = tRPCContext.procedure.use(errorLogger);

// Enforces Clerk authentication and resolves User document
const isAuthed = middleware(async ({ ctx, next }) => {
  if (!ctx.clerkUserId || !ctx.user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be signed in to perform this action",
    });
  }

  return next({
    ctx: {
      ...ctx,
      clerkUserId: ctx.clerkUserId,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = tRPCContext.procedure.use(errorLogger).use(isAuthed);

// Admin access = the ADMIN_EMAIL_1 / ADMIN_EMAIL_2 allowlist (see ./admin-access.ts). The DB
// `role` field is not trusted. Anyone else, signed in or not, gets NOT_FOUND so the API doesn't
// reveal that admin procedures exist. Two checks:
//   1. the DB user's email (synced from Clerk) is on the list: cheap, filters everyone else;
//   2. Clerk confirms that address is the user's VERIFIED primary email (the DB copy is just the
//      first address Clerk sent us, which isn't guaranteed to be verified).
// A confirmed result is cached briefly so the dashboard's queries don't each call Clerk.
const ADMIN_VERIFY_TTL_MS = 60_000;
const verifiedAdminCache = new Map<string, { email: string; expiresAt: number }>();

export function clearAdminVerificationCache() {
  verifiedAdminCache.clear();
}

async function hasVerifiedAdminEmail(clerkUserId: string, dbEmail: string): Promise<boolean> {
  const wanted = dbEmail.trim().toLowerCase();
  const cached = verifiedAdminCache.get(clerkUserId);
  if (cached && cached.expiresAt > Date.now() && cached.email === wanted) return true;

  try {
    const clerkUser = await clerkClient.users.getUser(clerkUserId);
    const verified = getVerifiedPrimaryEmail(clerkUser);
    if (!verified || verified.trim().toLowerCase() !== wanted || !isAdminEmail(verified)) return false;
    verifiedAdminCache.set(clerkUserId, { email: wanted, expiresAt: Date.now() + ADMIN_VERIFY_TTL_MS });
    return true;
  } catch (err) {
    console.error("[admin] Could not verify admin email with Clerk; denying access:", err);
    return false; // fail closed
  }
}

const isAdmin = middleware(async ({ ctx, next }) => {
  const denied = () => new TRPCError({ code: "NOT_FOUND", message: "Not found" });

  if (!ctx.clerkUserId || !ctx.user || !isAdminEmail(ctx.user.email)) throw denied();
  if (!(await hasVerifiedAdminEmail(ctx.clerkUserId, ctx.user.email))) throw denied();

  return next({
    ctx: {
      ...ctx,
      clerkUserId: ctx.clerkUserId,
      user: ctx.user,
    },
  });
});

export const adminProcedure = tRPCContext.procedure.use(errorLogger).use(isAdmin);
