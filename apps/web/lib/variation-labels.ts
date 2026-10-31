/** Human names for generated image variations (the server stores ids like "studio_white"). */
const VARIATION_LABELS: Record<string, { en: string; hi: string }> = {
  studio_white: { en: "Pure White Studio", hi: "प्योर व्हाइट स्टूडियो" },
  studio_premium: { en: "Styled Scene", hi: "स्टाइल्ड सीन" },
  lifestyle: { en: "Lifestyle", hi: "लाइफ़स्टाइल" },
  custom: { en: "Custom Edit", hi: "कस्टम एडिट" },
  model_front: { en: "On Model · Front", hi: "मॉडल पर · आगे से" },
  model_back: { en: "On Model · Back", hi: "मॉडल पर · पीछे से" },
  model_three_quarter: { en: "On Model · Side", hi: "मॉडल पर · साइड से" },
  fabric_closeup: { en: "Fabric Close-up", hi: "कपड़े का क्लोज़-अप" },
  worn_closeup: { en: "Worn · Close-up", hi: "पहना हुआ · क्लोज़-अप" },
  worn_wide: { en: "Worn on Model", hi: "मॉडल ने पहना" },
  on_fabric: { en: "On Fabric", hi: "कपड़े पर" },
  feature_panel: { en: "Feature Image", hi: "फ़ीचर फ़ोटो" },
  front_back_composite: { en: "Front & Back", hi: "आगे और पीछे" },
};

export function variationLabel(variationType: string | undefined | null, isHi: boolean): string {
  if (!variationType) return isHi ? "स्टूडियो" : "Studio";
  const label = VARIATION_LABELS[variationType];
  if (label) return isHi ? label.hi : label.en;
  // Unknown id: "studio_soft_shadow" -> "Studio soft shadow"
  const words = variationType.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
