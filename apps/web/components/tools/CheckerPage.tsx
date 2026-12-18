"use client";

import { useLanguage } from "~/providers/LanguageContext";
import { MARKETPLACE_IMAGE_RULES, type MarketplaceId } from "~/lib/marketplace-image-rules";
import { PhotoChecker } from "./PhotoChecker";

export function CheckerPage({ marketplaceId }: { marketplaceId: MarketplaceId }) {
  const { language } = useLanguage();
  const isHi = language === "hi";
  const rule = MARKETPLACE_IMAGE_RULES[marketplaceId];
  return (
    <main className="container mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">{isHi ? "मुफ़्त सेलर टूल" : "Free seller tool"}</p>
        <h1 className="font-serif text-3xl font-black tracking-tight sm:text-4xl">
          {isHi ? `${rule.name} प्रोडक्ट फ़ोटो चेकर` : `${rule.name} product photo checker`}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          {isHi
            ? `देखें कि आपकी फ़ोटो ${rule.name} के नियमों पर खरी उतरती है या नहीं — सफ़ेद बैकग्राउंड, साइज़, प्रोडक्ट कितना फ़्रेम भरता है, आकार और शार्पनेस। मुफ़्त, बिना साइनअप।`
            : `See if your photo meets ${rule.name}'s rules - white background, size, how much of the frame the product fills, shape and sharpness. Free, no sign-up.`}
        </p>
      </header>
      <PhotoChecker rule={rule} />
    </main>
  );
}
