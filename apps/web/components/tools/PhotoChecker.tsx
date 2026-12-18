"use client";

import { useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { toast } from "sonner";
import { CheckCircle2, CircleHelp, Download, ImagePlus, Loader2, Sparkles, XCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useLanguage } from "~/providers/LanguageContext";
import { trackEvent } from "~/lib/analytics";
import { MARKETPLACES, type MarketplaceImageRule } from "~/lib/marketplace-image-rules";
import { analyzePixels, evaluatePhoto, needsFix, type CheckResult } from "~/lib/photo-check";
import { decodeForCheck, renderResizedJpeg } from "~/lib/photo-check-browser";
import { handoffInvalidMessage, MAX_UPLOAD_BYTES, startPhotoHandoff } from "~/lib/photo-handoff";
import { looksLikeImage } from "~/lib/normalize-image";

interface Checked {
  file: File;
  preview: string;
  results: CheckResult[];
}

const STATUS_ICON = {
  pass: <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />,
  fail: <XCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />,
  unknown: <CircleHelp className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />,
};

/** Free marketplace photo checker. Everything runs in the browser; nothing is uploaded. */
export function PhotoChecker({ rule }: { rule: MarketplaceImageRule }) {
  const { language } = useLanguage();
  const isHi = language === "hi";
  const pick = (c: { en: string; hi: string }) => (isHi ? c.hi : c.en);
  const router = useRouter();
  const { isSignedIn } = useUser();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [fixing, setFixing] = useState(false);

  const check = async (file: File | undefined) => {
    if (!file || busy) return;
    if (!looksLikeImage(file) || file.size > MAX_UPLOAD_BYTES) {
      toast.error(handoffInvalidMessage(isHi));
      return;
    }
    setBusy(true);
    try {
      const decoded = await decodeForCheck(file);
      const analysis = analyzePixels(decoded.pixels);
      const results = evaluatePhoto(
        { width: decoded.width, height: decoded.height, fileBytes: file.size, mimeType: file.type, fileName: file.name },
        analysis,
        rule
      );
      if (checked) URL.revokeObjectURL(checked.preview);
      setChecked({ file: decoded.file, preview: URL.createObjectURL(decoded.file), results });
      trackEvent("tool_checker_run", {
        marketplace: rule.id,
        failedCount: results.filter((r) => r.status === "fail").length,
      });
    } catch {
      // Never leave the previous photo's results on screen for a photo that couldn't be read.
      setChecked((prev) => {
        if (prev) URL.revokeObjectURL(prev.preview);
        return null;
      });
      toast.error(isHi ? "यह फ़ोटो पढ़ी नहीं जा सकी। कोई दूसरी फ़ोटो आज़माएँ।" : "Couldn't read this photo. Please try another one.");
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    if (!checked) return;
    setDownloading(true);
    try {
      const blob = await renderResizedJpeg(checked.file, rule.exportSide);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${rule.id}-${rule.exportSide}px.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      trackEvent("tool_checker_download", { marketplace: rule.id });
    } catch {
      toast.error(isHi ? "डाउनलोड नहीं हो सका" : "Couldn't create the download");
    } finally {
      setDownloading(false);
    }
  };

  const fix = async () => {
    if (!checked || fixing) return;
    setFixing(true);
    try {
      trackEvent("tool_fix_clicked", { marketplace: rule.id });
      const res = await startPhotoHandoff(checked.file, "checker", isSignedIn);
      if (!res.ok) {
        toast.error(handoffInvalidMessage(isHi));
        return;
      }
      router.push(res.href);
    } finally {
      setFixing(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void check(e.dataTransfer.files?.[0]);
  };

  const showFix = checked ? needsFix(checked.results) : false;

  return (
    <div className="space-y-6">
      {/* Marketplace switcher */}
      <nav aria-label={isHi ? "मार्केटप्लेस" : "Marketplace"} className="flex flex-wrap gap-2">
        {MARKETPLACES.map((m) => (
          <Link
            key={m.id}
            href={`/tools/${m.slug}`}
            aria-current={m.id === rule.id ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
              m.id === rule.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {m.name}
          </Link>
        ))}
      </nav>

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-busy={busy}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/60 ${
          dragOver ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.heic,.heif"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            void check(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {busy ? <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" /> : <ImagePlus className="h-8 w-8 text-primary" aria-hidden="true" />}
        <p className="font-bold text-foreground">
          {busy
            ? isHi ? "फ़ोटो जाँची जा रही है…" : "Checking your photo…"
            : isHi ? `${rule.name} के लिए अपनी फ़ोटो जाँचें` : `Check your photo for ${rule.name}`}
        </p>
        <p className="text-sm text-muted-foreground">
          {isHi
            ? "टैप करें या फ़ोटो यहाँ छोड़ें · फ़ोटो आपके फ़ोन पर ही जाँची जाती है, अपलोड नहीं होती"
            : "Tap or drop a photo · it's checked on your device and never uploaded"}
        </p>
      </div>

      {checked && (
        <section aria-live="polite" className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="self-start overflow-hidden rounded-2xl border border-border bg-card">
            <div className="relative aspect-square min-h-0 bg-muted">
              <img src={checked.preview} alt={isHi ? "आपकी फ़ोटो" : "Your photo"} className="absolute inset-0 h-full w-full object-contain" />
            </div>
          </div>

          <div className="space-y-4">
            <ul className="space-y-3">
              {checked.results.map((r) => (
                <li key={r.id} className="flex gap-3 rounded-xl border border-border bg-card p-3">
                  {STATUS_ICON[r.status]}
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {pick(r.title)}
                      {!r.required && (
                        <span className="ml-2 text-xs font-medium text-muted-foreground">{isHi ? "(सुझाव)" : "(recommended)"}</span>
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">{pick(r.detail)}</p>
                  </div>
                </li>
              ))}
            </ul>

            <p className="text-xs text-muted-foreground">
              {isHi
                ? `ये अपने-आप होने वाली जाँचें हैं, गारंटी नहीं। नियम ${rule.source === "official" ? `${rule.name} की गाइडलाइंस` : "सेलर्स के आम अनुभव"} पर आधारित हैं (दिसंबर 2026)।`
                : `These are automatic checks, not a guarantee. Rules are based on ${rule.source === "official" ? `${rule.name}'s seller guidelines` : "common seller practice"} (Dec 2026).`}
            </p>

            <div className="flex flex-wrap gap-3">
              {showFix && (
                <Button onClick={fix} disabled={fixing} className="h-11 gap-2 rounded-xl font-bold">
                  {fixing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  {isHi ? "1 क्लिक में ठीक करें" : "Fix in 1 click"}
                </Button>
              )}
              <Button variant="outline" onClick={download} disabled={downloading} className="h-11 gap-2 rounded-xl font-semibold">
                {downloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                {isHi
                  ? `${rule.name} साइज़ में डाउनलोड करें (${rule.exportSide}px)`
                  : `Download resized for ${rule.name} (${rule.exportSide}px)`}
              </Button>
            </div>
            {showFix && (
              <p className="text-xs text-muted-foreground">
                {isHi
                  ? "\"ठीक करें\" से Peshkar इसी फ़ोटो से सफ़ेद बैकग्राउंड वाली स्टूडियो फ़ोटो बनाता है · साइनअप पर 3 मुफ़्त क्रेडिट"
                  : "\"Fix\" makes a white-background studio photo from this same photo · 3 free credits on sign-up"}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
