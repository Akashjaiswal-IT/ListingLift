import type { GenerationErrorCode } from "@repo/services";

interface ListingErrorFields {
  status?: string;
  errorCode?: GenerationErrorCode | null;
  errorMessage?: string | null;
  reEditStatus?: { errorMessage?: string | null } | null;
}

/**
 * The user-safe failure code for a listing. Old failed listings (before errorCode existed) have
 * none, so they fall back to the generic code.
 */
export function listingErrorCode(listing: ListingErrorFields): GenerationErrorCode | null {
  return listing.errorCode ?? (listing.status === "failed" ? "generation_failed" : null);
}

/**
 * Prepares a listing (a Mongoose document or a .lean() object) for a client response: raw internal
 * error text (errorMessage, reEditStatus.errorMessage) is removed and errorCode is filled in.
 * Mutates the object in memory only (it is never saved afterwards) and returns it, so the response
 * type stays exactly the listing type.
 */
export function toClientListing<T extends ListingErrorFields>(listing: T): T {
  const l: ListingErrorFields = listing;
  const code = listingErrorCode(l);
  if (code && l.errorCode !== code) l.errorCode = code;
  if (l.errorMessage !== undefined) l.errorMessage = undefined;
  if (l.reEditStatus && l.reEditStatus.errorMessage !== undefined) {
    l.reEditStatus.errorMessage = undefined;
  }
  return listing;
}
