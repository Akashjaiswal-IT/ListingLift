/**
 * Download a file by routing through our same-origin /api/download proxy.
 *
 * This prevents:
 * 1. Cross-Origin (CORS) blocks on cloud storage URLs
 * 2. Browsers ignoring the `download` attribute for cross-origin URLs
 * 3. Opening images in a new browser tab instead of saving to disk
 */

/** Thrown when the proxy answered but refused or failed (401/403/404/5xx). */
export class DownloadError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "DownloadError";
    this.status = status;
  }
}

/** Current UI language, read from <html lang> (LanguageProvider keeps it in sync). */
function uiIsHindi(): boolean {
  return typeof document !== "undefined" && document.documentElement.lang === "hi";
}

/** User-facing message for a failed download. Exported for tests. */
export function downloadErrorMessage(status: number, isHi: boolean): string {
  if (status === 401) {
    return isHi
      ? "डाउनलोड नहीं हो सका — कृपया दोबारा लॉग इन करें"
      : "Download failed — please sign in again";
  }
  if (status === 403 || status === 404) {
    return isHi
      ? "यह फ़ाइल डाउनलोड नहीं हो सकी — पेज रीफ़्रेश करके दोबारा कोशिश करें"
      : "This file couldn't be downloaded — refresh the page and try again";
  }
  return isHi
    ? "डाउनलोड विफल रहा — थोड़ी देर बाद दोबारा कोशिश करें"
    : "Download failed — please try again in a moment";
}

function clickAnchor(href: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Saves the file. Throws a {@link DownloadError} (with a message in the
 * current UI language, ready for `toast.error(err.message)`) when the server
 * refuses or fails, so callers' existing catch blocks show a toast instead of
 * the browser silently navigating to an error page. Only a network-level
 * failure (fetch itself threw) falls back to a plain same-origin link.
 */
export async function downloadFile(url: string, filename: string): Promise<void> {
  const downloadUrl = `/api/download?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;

  let res: Response;
  try {
    res = await fetch(downloadUrl);
  } catch {
    // Network error (offline blip, aborted fetch): let the browser try the
    // same-origin link directly. The server sets Content-Disposition:
    // attachment, so this downloads instead of navigating.
    clickAnchor(downloadUrl, filename);
    return;
  }

  if (!res.ok) {
    throw new DownloadError(res.status, downloadErrorMessage(res.status, uiIsHindi()));
  }

  let blob: Blob;
  try {
    blob = await res.blob();
  } catch {
    // The body stream broke mid-way: same network-level fallback as above.
    clickAnchor(downloadUrl, filename);
    return;
  }

  const blobUrl = URL.createObjectURL(blob);
  clickAnchor(blobUrl, filename);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
}
