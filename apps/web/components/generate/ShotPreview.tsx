"use client";

import { Coins, ImageIcon } from "lucide-react";
import { plannedShots, type ProductCategory, type ShotLabelKey } from "~/lib/categories";

type GenType = "listing_product" | "listing_kit";

const SHOT_LABELS: Record<ShotLabelKey, { en: string; hi: string }> = {
  white: { en: "White background", hi: "सफ़ेद बैकग्राउंड" },
  white_back: { en: "White background, back", hi: "सफ़ेद बैकग्राउंड, पीछे से" },
  white_angle: { en: "White background, 2nd angle", hi: "सफ़ेद बैकग्राउंड, दूसरा कोण" },
  model_front: { en: "On model, front", hi: "मॉडल पर, आगे से" },
  model_back: { en: "On model, back", hi: "मॉडल पर, पीछे से" },
  model_three_quarter: { en: "On model, side turn", hi: "मॉडल पर, तिरछा" },
  fabric_closeup: { en: "Fabric close-up", hi: "कपड़े का क्लोज़-अप" },
  worn_closeup: { en: "Worn, close-up", hi: "पहना हुआ, क्लोज़-अप" },
  worn_wide: { en: "Worn, wider view", hi: "पहना हुआ, पूरा लुक" },
  on_fabric: { en: "On silk / velvet", hi: "सिल्क / वेलवेट पर" },
  feature_panel: { en: "Feature panel", hi: "फ़ीचर पैनल" },
  front_back: { en: "Front + back together", hi: "आगे + पीछे एक साथ" },
  styled: { en: "Styled scene", hi: "स्टाइल्ड सीन" },
  lifestyle: { en: "In use / lifestyle", hi: "इस्तेमाल में / लाइफ़स्टाइल" },
};

export function shotLabel(key: ShotLabelKey, isHi: boolean): string {
  return isHi ? SHOT_LABELS[key].hi : SHOT_LABELS[key].en;
}

function kitNote(category: ProductCategory, isHi: boolean): string | null {
  if (category === "clothing")
    return isHi ? "6 फ़ोटो, मॉडल वाली फ़ोटो सहित — फ़ोटो कितनी भी हों, कीमत वही।" : "6 images incl. model shots — same price for any number of photos.";
  if (category === "jewellery")
    return isHi ? "6 फ़ोटो, पहनी हुई फ़ोटो सहित — फ़ोटो कितनी भी हों, कीमत वही।" : "6 images incl. worn-on-model shots — same price for any number of photos.";
  if (category === "electronics")
    return isHi ? "6 फ़ोटो, फ़ीचर पैनल सहित — फ़ोटो कितनी भी हों, कीमत वही।" : "6 images incl. feature panels — same price for any number of photos.";
  return null;
}

interface ShotPreviewProps {
  category: ProductCategory;
  type: GenType;
  photoCount: number;
  featureCount: number;
  credits: number;
  isPro: boolean;
  isHi: boolean;
}

/** "You'll get:" — the planned images as labelled chips, plus the exact price. */
export function ShotPreview({ category, type, photoCount, featureCount, credits, isPro, isHi }: ShotPreviewProps) {
  const shots = plannedShots(category, type, Math.max(1, photoCount), Math.max(1, featureCount));
  const note = type === "listing_kit" ? kitNote(category, isHi) : null;

  return (
    <section aria-labelledby="shot-preview-title" className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="shot-preview-title" className="text-sm font-bold text-foreground">
          {isHi ? `आपको मिलेंगी: ${shots.length} फ़ोटो` : `You'll get: ${shots.length} images`}
        </h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
          <Coins className="h-3.5 w-3.5" aria-hidden="true" />
          {isHi ? `${credits} क्रेडिट` : `${credits} credits`}
          {isPro && <span className="font-semibold">· Pro</span>}
        </span>
      </div>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shots.map((key, i) => (
          <li
            key={`${key}-${i}`}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-2 text-xs font-semibold text-foreground"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="text-muted-foreground">{i + 1}. </span>
              {shotLabel(key, isHi)}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        {note ? `${note} ` : ""}
        {isHi ? "साथ में लिस्टिंग टेक्स्ट और सोशल कार्ड भी।" : "Plus listing text and social cards."}
      </p>
    </section>
  );
}
