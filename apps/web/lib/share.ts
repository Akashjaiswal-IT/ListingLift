import { toast } from "sonner";
import { copyToClipboard } from "./clipboard";
import { downloadFile } from "./download";

export interface ShareImagesOptions {
  /** Presigned image URLs (fetched through our same-origin /api/download proxy). */
  imageUrls: string[];
  /** Caption / listing text to send along. Copied to the clipboard first. */
  caption?: string;
  /** Base name for the shared files, e.g. "kurti" -> kurti-1.jpg */
  fileBaseName?: string;
  /** Listing id, used to keep file names unique when the title has no Latin letters. */
  listingId?: string;
  isHi: boolean;
}

async function toFile(url: string, name: string): Promise<File> {
  const res = await fetch(`/api/download?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

export function safeFileBaseName(base: string | undefined): string {
  const cleaned = (base || "peshkar")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned || "peshkar";
}

/** Short, stable, filename-safe tag for a string (FNV-1a, base36). */
function shortHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36).padStart(6, "0").slice(-6);
}

/**
 * File base name for shared/downloaded photos. A title with no Latin letters
 * (e.g. Hindi) collapses to "peshkar", so add a short suffix that differs per
 * listing - otherwise every Hindi listing saves as peshkar-1.jpg and files
 * overwrite each other. Prefers the listing id (its last 6 hex chars: the
 * first ones are a timestamp shared by listings made minutes apart), then a
 * hash of the first image's path (stable per listing, presign query ignored),
 * then the current time.
 */
export function shareFileBaseName(
  title: string | undefined,
  opts: { listingId?: string; firstUrl?: string; now?: number } = {}
): string {
  const base = safeFileBaseName(title);
  if (base !== "peshkar") return base;
  const id = (opts.listingId || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (id) return `peshkar-${id.slice(-6)}`;
  if (opts.firstUrl) {
    const path = opts.firstUrl.split("?")[0] || opts.firstUrl;
    return `peshkar-${shortHash(path)}`;
  }
  return `peshkar-${(opts.now ?? Date.now()).toString(36).slice(-6)}`;
}

/**
 * Share product images (+ caption) to WhatsApp, Instagram etc. through the
 * phone's native share sheet. The caption is copied first because many apps
 * (WhatsApp included) drop the text when images are shared, so the seller can
 * paste it. Where sharing files is not supported (most desktops), it downloads
 * ONE image (browsers block a burst of automatic downloads after the first)
 * and opens WhatsApp with the caption instead.
 */
export async function shareImagesWithCaption({ imageUrls, caption, fileBaseName, listingId, isHi }: ShareImagesOptions) {
  const urls = imageUrls.filter(Boolean);

  if (caption) {
    const copied = await copyToClipboard(caption);
    if (copied) {
      toast.success(isHi ? "कैप्शन कॉपी हो गया — व्हाट्सएप में पेस्ट करें" : "Caption copied — paste it in WhatsApp");
    }
  }

  const base = shareFileBaseName(fileBaseName, { listingId, firstUrl: urls[0] });
  let files: File[] = [];
  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function";

  if (canShareFiles && urls.length) {
    try {
      files = await Promise.all(urls.map((u, i) => toFile(u, `${base}-${i + 1}.jpg`)));
    } catch {
      files = [];
    }
  }

  if (files.length && navigator.canShare({ files })) {
    const share = () => navigator.share({ files, text: caption || undefined });
    try {
      await share();
      return;
    } catch (err: any) {
      if (err?.name === "AbortError") return; // the seller closed the share sheet
      if (err?.name === "NotAllowedError") {
        // Preparing the photos took too long and the browser no longer treats
        // this as a tap; one more tap on the toast button opens the share sheet.
        toast(isHi ? "फ़ोटो शेयर के लिए तैयार हैं" : "Photos are ready to share", {
          action: {
            label: isHi ? "शेयर करें" : "Share",
            onClick: () => {
              share().catch(() => undefined);
            },
          },
          duration: 15000,
        });
        return;
      }
      // anything else: use the fallback below
    }
  }

  // Fallback (desktop / unsupported browsers): save the first image and open
  // WhatsApp with the caption. Only one download: Chrome and others block the
  // 2nd+ automatic download without a permission prompt, so a loop silently
  // lost most photos. The full set is one click away via "Download Complete ZIP"
  // and each photo's own download button on the listing page.
  if (urls.length) {
    const many = urls.length > 1;
    try {
      await downloadFile(urls[0]!, many ? `${base}-1.jpg` : `${base}.jpg`);
      toast.info(
        many
          ? isHi
            ? `पहली फ़ोटो डाउनलोड हो गई — बाकी ${urls.length - 1} फ़ोटो लिस्टिंग पेज के "पूरा ZIP डाउनलोड करें" से लें`
            : `First photo downloaded — get the other ${urls.length - 1} with "Download Complete ZIP" on the listing page`
          : isHi
            ? "फ़ोटो डाउनलोड हो गई — व्हाट्सएप में अटैच करें"
            : "Photo downloaded — attach it in WhatsApp",
        { duration: many ? 8000 : undefined }
      );
    } catch (err: any) {
      toast.error(err?.message || (isHi ? "फ़ोटो डाउनलोड नहीं हो सकी" : "Couldn't download the photo"));
    }
  }
  if (caption) {
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(caption)}`, "_blank", "noopener");
  }
}
