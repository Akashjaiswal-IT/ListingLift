"use client";

import { use, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ArrowLeft,
  RotateCw,
  Coins,
  CheckCircle2,
  Wand2,
  Image as ImageIcon,
  AlertCircle,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "~/components/ui/card";
import { Textarea } from "~/components/ui/textarea";
import { trpc } from "~/trpc/client";
import { useCreditStore } from "~/stores/useCreditStore";
import { toast } from "sonner";
import { InsufficientCreditsDialog } from "~/components/credits/InsufficientCreditsDialog";
import { variationLabel } from "~/lib/variation-labels";
import { useLanguage } from "~/providers/LanguageContext";
import { userErrorMessage } from "~/lib/analytics";

export default function ReEditPage({
  params,
}: {
  params: Promise<{ listingId: string; imageId: string }>;
}) {
  const router = useRouter();
  const resolvedParams = use(params);
  const { listingId, imageId } = resolvedParams;
  const { language } = useLanguage();
  const isHi = language === "hi";

  const { balance, deductLocal } = useCreditStore();
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [failureError, setFailureError] = useState<string | null>(null);
  const [showBuyCredits, setShowBuyCredits] = useState(false);

  const utils = trpc.useUtils();
  const listingQuery = trpc.listing.getById.useQuery({ id: listingId });
  const reEditMutation = trpc.generate.reEditImage.useMutation();

  const listing = listingQuery.data;
  const currentImage = listing?.generatedImages?.find(
    (img: any) => String(img._id) === imageId
  );
  const originalImage = listing?.originalImages?.[0];

  const presetPrompts = isHi
    ? [
        "सॉफ्ट एम्बिएंट शैडो के साथ क्लीन मिनिमल व्हाइट स्टूडियो बैकग्राउंड",
        "हल्की रिम लाइटिंग के साथ लक्ज़री डार्क मार्बल काउंटरटॉप",
        "खिड़की से आती गुनगुनी सुबह की प्राकृतिक धूप",
        "पीतल के बर्तनों और गेंदे के फूलों के साथ भारतीय फेस्टिव बैकड्रॉप",
        "नेचुरल डेलाइट के साथ आधुनिक स्कैंडिनेवियन वुडन सर्फेस",
      ]
    : [
        "Clean minimal white studio with soft ambient shadows",
        "Luxury dark marble countertop with subtle rim lighting",
        "Warm lifestyle sunlight streaming through a window",
        "Festive Indian backdrop with brass accents and marigold flowers",
        "Modern Scandinavian wooden surface with natural daylight",
      ];

  const handleReEdit = async () => {
    if (!prompt.trim()) {
      toast.error(isHi ? "कृपया री-एडिट के लिए निर्देश दर्ज करें" : "Please enter instructions for the re-edit");
      return;
    }

    if (balance < 1) {
      setShowBuyCredits(true);
      return;
    }

    try {
      setFailureError(null);
      setIsSubmitting(true);
      await reEditMutation.mutateAsync({
        listingObjectId: listingId,
        generatedImageId: imageId,
        newPrompt: prompt,
      });

      toast.success(isHi ? "री-एडिट शुरू हुआ! AI द्वारा प्रोसेस किया जा रहा है..." : "Re-edit started! Processing with AI...");
      deductLocal(1);
      utils.credits.getBalance.invalidate();
      utils.user.getCreditBalance.invalidate();
      setIsPolling(true);
    } catch (err: any) {
      toast.error(
        userErrorMessage(err, isHi ? "री-एडिट शुरू करने में विफल" : "Failed to start re-edit", {
          listingId,
          imageId,
          action: "start_re_edit",
        })
      );
      setIsSubmitting(false);
    }
  };

  // Poll for completion while isPolling is true
  useEffect(() => {
    if (!isPolling) return;

    const interval = setInterval(async () => {
      const res = await listingQuery.refetch();
      const updatedListing = res.data;
      if (!updatedListing) return;

      const reEdit = (updatedListing as any).reEditStatus;
      const targetMatches = !reEdit?.targetImageId || reEdit.targetImageId === imageId;

      // Check if image was replaced in generatedImages
      const replaced = updatedListing.generatedImages?.some(
        (img: any) => String(img._id) === imageId && !img.isLatest
      );

      // 1. Success condition: reEdit marked completed for this image OR old image marked replaced
      if ((reEdit?.status === "completed" && targetMatches) || replaced) {
        clearInterval(interval);
        setIsPolling(false);
        setIsSubmitting(false);
        await Promise.allSettled([
          utils.credits.getBalance.invalidate(),
          utils.user.getCreditBalance.invalidate(),
          utils.listing.getById.invalidate({ id: listingId }),
          utils.listing.list.invalidate(),
        ]);
        toast.success(isHi ? "फ़ोटो री-एडिट सफल! अपडेटेड परिणाम लोड हो रहे हैं..." : "Image re-edited successfully! Loading updated deliverables...");
        router.push(`/app/listing/${listingId}`);
        return;
      }

      // 2. Failure condition: reEdit marked failed
      if (reEdit?.status === "failed" && targetMatches) {
        clearInterval(interval);
        setIsPolling(false);
        setIsSubmitting(false);
        await Promise.allSettled([
          utils.credits.getBalance.invalidate(),
          utils.user.getCreditBalance.invalidate(),
          utils.user.getCreditHistory.invalidate(),
          utils.listing.getById.invalidate({ id: listingId }),
        ]);
        const refundNote = isHi
          ? "री-एडिट विफल रहा। आपका 1 क्रेडिट वापस कर दिया गया है।"
          : "Re-edit generation failed. Your 1 credit has been refunded.";
        toast.error(refundNote);
        setFailureError(refundNote);
        return;
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [isPolling, listingId, imageId, listingQuery, router, utils, isHi]);

  if (listingQuery.isLoading) {
    return (
      <div className="container mx-auto max-w-4xl py-20 text-center">
        <div className="h-10 w-10 mx-auto rounded-full border-2 border-primary border-t-transparent animate-spin mb-4" />
        <p className="text-muted-foreground text-sm font-medium">
          {isHi ? "री-एडिट के लिए स्टूडियो इमेज लोड हो रही है..." : "Loading studio image for re-edit..."}
        </p>
      </div>
    );
  }

  if (!listing || !currentImage) {
    return (
      <div className="container mx-auto max-w-md py-20 text-center space-y-4">
        <h2 className="text-xl font-bold font-serif">{isHi ? "फ़ोटो नहीं मिली" : "Image not found"}</h2>
        <Link href={`/app/listing/${listingId}`}>
          <Button variant="outline">{isHi ? "कैटलॉग पर वापस जाएं" : "Back to Listing"}</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
      <InsufficientCreditsDialog
        open={showBuyCredits}
        onOpenChange={setShowBuyCredits}
        needed={1}
        balance={balance}
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/40 pb-6">
        <div>
          <Link href={`/app/listing/${listingId}`}>
            <Button variant="ghost" size="sm" className="gap-1.5 -ml-3 text-muted-foreground mb-2">
              <ArrowLeft className="h-4 w-4" /> {isHi ? "कैटलॉग परिणामों पर वापस जाएं" : "Back to Listing Deliverables"}
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="capitalize text-xs">
              {isHi ? "AI फ़ोटो री-एडिट" : "AI Photo Re-Edit"}
            </Badge>
            {currentImage.variationType && (
              <Badge variant="outline" className="capitalize text-xs text-muted-foreground">
                {variationLabel(currentImage.variationType, isHi)}
              </Badge>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-tight mt-1 text-foreground">
            {isHi ? "स्टूडियो शॉट को संशोधित और री-जनरेट करें" : "Refine & Re-generate Studio Shot"}
          </h1>
        </div>

        {/* Credit cost badge */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-credit/30 bg-credit/10 px-4 py-2 text-sm font-semibold text-credit">
            <Coins className="h-4 w-4 text-credit" />
            <span>{isHi ? "लागत: 1 क्रेडिट" : "Cost: 1 Credit"}</span>
            <span className="text-xs font-normal">({balance} {isHi ? "उपलब्ध" : "available"})</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Comparison & Control */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side: Visual Comparison */}
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Original Input Photo */}
            <Card className="border-border/60 overflow-hidden bg-card">
              <CardHeader className="py-3 px-4 border-b border-border/40 bg-muted/20">
                <CardTitle className="text-xs font-semibold flex items-center gap-1.5 text-muted-foreground">
                  <ImageIcon className="h-3.5 w-3.5" /> {isHi ? "मूल इनपुट फ़ोटो" : "Original Photo"}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3">
                <div className="aspect-square rounded-lg overflow-hidden bg-muted/40 relative">
                  {originalImage?.url ? (
                    <img
                      src={originalImage.url}
                      alt="Original product"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                      {isHi ? "कोई मूल फ़ोटो नहीं" : "No original preview"}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Current Generated Photo */}
            <Card className="border-primary/40 overflow-hidden bg-card shadow-md">
              <CardHeader className="py-3 px-4 border-b border-primary/20 bg-primary/5">
                <CardTitle className="text-xs font-semibold flex items-center justify-between text-primary">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> {isHi ? "वर्तमान स्टूडियो शॉट" : "Current Studio Shot"}
                  </span>
                  <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                    {variationLabel(currentImage.variationType, isHi)}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3">
                <div className="aspect-square rounded-lg overflow-hidden bg-muted/40 relative">
                  <img
                    src={currentImage.url}
                    alt="Current studio photo"
                    className="w-full h-full object-cover"
                  />
                  {isPolling && (
                    <div className="absolute inset-0 bg-background/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-10 animate-in fade-in duration-300">
                      <div className="relative mb-4">
                        <div className="h-14 w-14 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                        <Sparkles className="h-6 w-6 text-primary absolute inset-0 m-auto animate-pulse" />
                      </div>
                      <p className="text-sm font-bold text-foreground">
                        {isHi ? "AI री-एडिट प्रक्रिया में है..." : "AI Re-edit in Progress..."}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1.5 max-w-[240px] leading-relaxed">
                        {isHi
                          ? "AI आपके निर्देशों के अनुसार फ़ोटो बना रहा है।"
                          : "AI is applying your changes to the photo."}
                      </p>
                      <div className="mt-4 flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary font-medium">
                        <span className="h-2 w-2 rounded-full bg-primary animate-ping" />
                        {isHi ? "लगभग तैयार..." : "Almost there..."}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Previous Prompt Used */}
          <div className="p-4 rounded-xl border border-border/40 bg-muted/10 text-xs space-y-1">
            <span className="font-semibold text-muted-foreground">
              {isHi ? "इस शॉट के लिए इस्तेमाल किया गया प्रॉम्प्ट:" : "Prompt used for this shot:"}
            </span>
            <p className="text-foreground/80 font-mono text-xs leading-relaxed">
              {currentImage.promptUsed || (isHi ? "यथार्थवादी शैडो के साथ मानक स्टूडियो रोशनी" : "Standard studio illumination with realistic shadows")}
            </p>
          </div>
        </div>

        {/* Right Side: Re-edit Instructions & Submission */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-border/60 bg-card shadow-sm">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 font-serif font-bold text-foreground">
                <Wand2 className="h-4 w-4 text-primary" />
                {isHi ? "अपने बदलाव का विवरण दें" : "Describe Your Changes"}
              </CardTitle>
              <CardDescription className="text-xs">
                {isHi
                  ? "AI को बताएं कि क्या बदलना है। AI को प्रोडक्ट को बिना बदले रखने का निर्देश दिया जाता है।"
                  : "Tell the AI what to change. It is instructed to keep the product itself unchanged."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {failureError && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-semibold block">
                      {isHi ? "री-एडिट पूरा नहीं हो सका" : "Re-edit Failed"}
                    </span>
                    <span>{failureError}</span>
                  </div>
                </div>
              )}

              <Textarea
                placeholder={isHi ? "उदा. बैकग्राउंड को सॉफ्ट पेस्टल पिंक मार्बल में बदलें, लाइटिंग को अधिक वॉर्म बनाएं..." : "e.g. Change the background to a soft pastel pink marble surface, make lighting warmer and add subtle floral shadows on the right..."}
                className="h-28 text-sm resize-none"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={isSubmitting || isPolling}
              />

              {/* Quick Preset Ideas */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {isHi ? "त्वरित सुझाव प्रॉम्प्ट्स" : "Quick Inspiration Presets"}
                </label>
                <div className="flex flex-col gap-1.5">
                  {presetPrompts.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPrompt(p)}
                      disabled={isSubmitting || isPolling}
                      className="text-left text-xs px-2.5 py-1.5 rounded-lg border border-border/40 hover:bg-muted/50 hover:border-primary/40 text-muted-foreground hover:text-foreground transition-all truncate"
                    >
                      + {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notice */}
              <div className="flex items-start gap-2 p-3 rounded-lg bg-credit/10 border border-credit/20 text-credit text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  {isHi ? (
                    <>
                      री-एडिट में <strong>1 क्रेडिट</strong> लगता है। पुनर्निर्मित छवि आपके सक्रिय कैटलॉग में इसे रिप्लेस कर देगी।
                    </>
                  ) : (
                    <>
                      Re-editing uses <strong>1 credit</strong>. The regenerated image will replace this shot in your active catalog while keeping full historical records.
                    </>
                  )}
                </span>
              </div>

              {/* Action Button */}
              {balance < 1 && !isSubmitting && !isPolling && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
                  <span className="text-foreground">
                    {isHi ? "री-एडिट के लिए 1 क्रेडिट चाहिए।" : "You need 1 credit to re-edit."}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setShowBuyCredits(true)}>
                    {isHi ? "क्रेडिट खरीदें" : "Buy credits"}
                  </Button>
                </div>
              )}
              <Button
                onClick={handleReEdit}
                disabled={isSubmitting || isPolling || !prompt.trim() || balance < 1}
                className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl shadow-md gap-2"
              >
                {isSubmitting || isPolling ? (
                  <>
                    <RotateCw className="h-4 w-4 animate-spin" />
                    {isHi ? "संशोधन जनरेट हो रहा है..." : "Generating Refinement..."}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {isHi ? "शॉट दोबारा जनरेट करें (1 क्रेडिट)" : "Re-generate Shot (1 Credit)"}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
