"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Copy, Loader2, Plus, Sparkles, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { trpc } from "~/trpc/client";
import { useLanguage } from "~/providers/LanguageContext";
import { copyToClipboard } from "~/lib/clipboard";
import { trackEvent, userErrorMessage } from "~/lib/analytics";

const MAX_FEATURES = 5;

/** Free listing title & description writer (signed-in, limited free uses, no credits). */
export function TitleWriter() {
  const { language } = useLanguage();
  const isHi = language === "hi";
  const utils = trpc.useUtils();
  const quota = trpc.tools.writerQuota.useQuery();
  const write = trpc.tools.writeListingCopy.useMutation({
    onSuccess: () => {
      trackEvent("tool_writer_generated", { language });
      void utils.tools.writerQuota.invalidate();
    },
    onError: (err) => {
      if (err.data?.code === "TOO_MANY_REQUESTS") trackEvent("tool_writer_limit_hit");
      toast.error(userErrorMessage(err, isHi ? "लिखा नहीं जा सका" : "Couldn't write it", { action: "free_writer" }));
      void utils.tools.writerQuota.invalidate();
    },
  });

  const [productName, setProductName] = useState("");
  const [features, setFeatures] = useState<string[]>([""]);
  const [copied, setCopied] = useState<string | null>(null);

  const setFeature = (i: number, v: string) => setFeatures((f) => f.map((x, j) => (j === i ? v : x)));
  const submit = () => {
    if (productName.trim().length < 2) {
      toast.error(isHi ? "प्रोडक्ट का नाम लिखें" : "Please enter the product name");
      return;
    }
    write.mutate({
      productName: productName.trim(),
      features: features.map((f) => f.trim()).filter(Boolean),
      language: isHi ? "hi" : "en",
    });
  };
  const copy = async (key: string, text: string) => {
    if (await copyToClipboard(text)) {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } else {
      toast.error(isHi ? "कॉपी नहीं हो सका" : "Couldn't copy");
    }
  };

  const q = quota.data;
  let quotaNote: string | null = null;
  if (q === null) {
    quotaNote = isHi ? "बचे हुए मुफ़्त प्रयास अभी नहीं दिख रहे" : "Free tries left can't be shown right now";
  } else if (q && !q.allowed) {
    quotaNote = isHi ? "आपके मुफ़्त प्रयास अभी के लिए पूरे हो गए" : "You've used your free tries for now";
  } else if (q) {
    const left = q.remaining.day;
    quotaNote = isHi
      ? `आज ${left} मुफ़्त प्रयास बाकी · इस हफ़्ते ${q.remaining.week} · इस साल ${q.remaining.year}`
      : `${left} free ${left === 1 ? "try" : "tries"} left today · ${q.remaining.week} this week · ${q.remaining.year} this year`;
  }

  const result = write.data;
  const copyBtn = (key: string, text: string) => (
    <Button variant="ghost" size="sm" onClick={() => copy(key, text)} className="h-7 gap-1 text-xs font-bold text-primary">
      {copied === key ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied === key ? (isHi ? "कॉपी हुआ" : "Copied") : isHi ? "कॉपी" : "Copy"}
    </Button>
  );

  return (
    <main className="container mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">{isHi ? "मुफ़्त टूल" : "Free tool"}</p>
        <h1 className="font-serif text-3xl font-black tracking-tight">
          {isHi ? "लिस्टिंग टाइटल और विवरण लेखक" : "Listing title & description writer"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isHi
            ? "प्रोडक्ट का नाम और कुछ खूबियाँ लिखें — हम मार्केटप्लेस के लिए टाइटल, विवरण, बुलेट पॉइंट और कीवर्ड लिखेंगे। कोई क्रेडिट नहीं लगता।"
            : "Enter the product name and a few features. We'll write a marketplace title, description, bullet points and keywords. No credits used."}
        </p>
        {quotaNote && <p className="text-sm font-semibold text-foreground">{quotaNote}</p>}
      </header>

      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">{isHi ? "प्रोडक्ट का नाम" : "Product name"}</span>
          <Input
            value={productName}
            maxLength={120}
            onChange={(e) => setProductName(e.target.value)}
            placeholder={isHi ? "जैसे: महिलाओं की कॉटन कुर्ती" : "e.g. Women's cotton kurti"}
          />
        </label>
        <div className="space-y-1.5">
          <span className="text-sm font-bold">{isHi ? "खूबियाँ (5 तक)" : "Features (up to 5)"}</span>
          {features.map((f, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={f}
                maxLength={80}
                onChange={(e) => setFeature(i, e.target.value)}
                placeholder={isHi ? "जैसे: शुद्ध कॉटन" : "e.g. pure cotton"}
                aria-label={isHi ? `खूबी ${i + 1}` : `Feature ${i + 1}`}
              />
              {features.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setFeatures((fs) => fs.filter((_, j) => j !== i))}
                  aria-label={isHi ? "हटाएँ" : "Remove"}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          {features.length < MAX_FEATURES && (
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setFeatures((fs) => [...fs, ""])}>
              <Plus className="h-3.5 w-3.5" /> {isHi ? "खूबी जोड़ें" : "Add feature"}
            </Button>
          )}
        </div>
        <Button onClick={submit} disabled={write.isPending || q?.allowed === false} className="h-11 w-full gap-2 rounded-xl font-bold">
          {write.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {write.isPending ? (isHi ? "लिखा जा रहा है…" : "Writing…") : isHi ? "मुफ़्त में लिखें" : "Write it free"}
        </Button>
      </div>

      {result && (
        <section aria-live="polite" className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{isHi ? "टाइटल" : "Title"}</h2>
              {copyBtn("title", result.seoTitle)}
            </div>
            <p className="font-semibold">{result.seoTitle}</p>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{isHi ? "विवरण" : "Description"}</h2>
              {copyBtn("desc", result.seoDescription)}
            </div>
            <p className="text-sm">{result.seoDescription}</p>
          </div>
          {result.keyFeatures.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {isHi ? "बुलेट पॉइंट" : "Bullet points"}
                </h2>
                {copyBtn("bullets", result.keyFeatures.map((b) => `• ${b}`).join("\n"))}
              </div>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {result.keyFeatures.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}
          {result.keywords.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{isHi ? "कीवर्ड" : "Keywords"}</h2>
                {copyBtn("keywords", result.keywords.join(", "))}
              </div>
              <p className="text-sm text-muted-foreground">{result.keywords.join(", ")}</p>
            </div>
          )}
          <div className="rounded-xl bg-primary/5 p-4">
            <p className="text-sm font-semibold">{isHi ? "अब इसी प्रोडक्ट की स्टूडियो फ़ोटो बनाएँ" : "Now make studio photos for this product"}</p>
            <Button asChild className="mt-3 h-10 gap-2 rounded-xl font-bold">
              <Link href="/app/generate">
                <Sparkles className="h-4 w-4" />
                {isHi ? "इस प्रोडक्ट की स्टूडियो फ़ोटो बनाएँ" : "Make studio photos for this product"}
              </Link>
            </Button>
          </div>
        </section>
      )}
    </main>
  );
}
