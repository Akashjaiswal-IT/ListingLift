"use client";

import { useEffect, useState } from "react";
import { Camera, Check, ChevronDown, X } from "lucide-react";
import type { ProductCategory } from "~/lib/categories";

type GenType = "listing_product" | "listing_kit";

const STORAGE_KEY = "peshkar:photo-guide-collapsed";

function readCollapsed(): ProductCategory[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCollapsed(list: ProductCategory[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Private mode / blocked storage: the guide just opens again next time.
  }
}

/** Short guide text per category + type. */
export function photoGuideText(category: ProductCategory, type: GenType, isHi: boolean): string {
  if (category === "clothing") {
    return type === "listing_kit"
      ? isHi
        ? "फ़ोटो 1: आगे का हिस्सा। फ़ोटो 2: पीछे का हिस्सा। दोनों कपड़े पूरी तरह खोलकर, समतल बिछाकर या टाँगकर, अच्छी रोशनी में।"
        : "Photo 1: the FRONT. Photo 2: the BACK. Both fully unfolded, laid flat or hung, in good light."
      : isHi
        ? "कपड़े को समतल बिछाएँ या टाँगें, पूरा खोलकर, आगे का हिस्सा कैमरे की ओर, अच्छी रोशनी में।"
        : "Lay the garment flat or hang it, fully unfolded, front side facing the camera, in good light.";
  }
  if (category === "electronics") {
    return type === "listing_kit"
      ? isHi
        ? "फ़ोटो 1: आगे का हिस्सा। फ़ोटो 2: पीछे का हिस्सा, अगर ज़रूरी हो (पोर्ट, बटन, कैमरा)। उंगलियों के निशान और धूल पोंछ लें।"
        : "Photo 1: the front. Photo 2: the back, if it matters (ports, buttons, camera). Wipe off fingerprints and dust."
      : isHi
        ? "सामने से सीधी फ़ोटो, अच्छी रोशनी में। उंगलियों के निशान और धूल पोंछ लें।"
        : "Shoot the front straight on, in good light. Wipe off fingerprints and dust.";
  }
  if (category === "jewellery") {
    return isHi
      ? "पीस को सादी सतह पर तेज़, नरम रोशनी में रखें। फ़्रेम भरें और फ़ोकस साफ़ रखें।"
      : "Place the piece on a plain surface in bright, soft light. Fill the frame and keep it in focus.";
  }
  return isHi
    ? "प्रोडक्ट को सादी सतह पर अच्छी रोशनी में रखें, पूरा प्रोडक्ट फ़्रेम में दिखे।"
    : "Place the product on a plain surface in good light, with the whole product in the frame.";
}

/* ---------- tiny do / don't illustrations (inline SVG, theme-aware) ---------- */

const svgProps = {
  viewBox: "0 0 64 64",
  className: "h-14 w-14",
  "aria-hidden": true,
} as const;

function GarmentDo() {
  return (
    <svg {...svgProps}>
      <rect x="2" y="2" width="60" height="60" rx="8" className="fill-muted" />
      <path
        d="M22 14l-10 6 4 9 5-2v23h22V27l5 2 4-9-10-6c-1 4-5 6-10 6s-9-2-10-6z"
        className="fill-primary/25 stroke-primary"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GarmentDont() {
  return (
    <svg {...svgProps}>
      <rect x="2" y="2" width="60" height="60" rx="8" className="fill-muted" />
      <path
        d="M16 34c4-6 10-10 18-9 6 1 10-2 14 2 3 3-1 8 2 12-5 3-10 1-15 4-6 3-13 1-17-3-2-2-4-3-2-6z"
        className="fill-muted-foreground/25 stroke-muted-foreground"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M24 34c5 2 9-1 14 1M27 40c4 1 7-1 11 0" className="stroke-muted-foreground" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function DeviceDo() {
  return (
    <svg {...svgProps}>
      <rect x="2" y="2" width="60" height="60" rx="8" className="fill-muted" />
      <rect x="22" y="10" width="20" height="44" rx="4" className="fill-primary/20 stroke-primary" strokeWidth="2" />
      <rect x="25" y="15" width="14" height="32" rx="1.5" className="fill-primary/40" />
      <circle cx="32" cy="50" r="1.6" className="fill-primary" />
    </svg>
  );
}

function DeviceDont() {
  return (
    <svg {...svgProps}>
      <rect x="2" y="2" width="60" height="60" rx="8" className="fill-muted" />
      <g transform="rotate(-28 32 34)">
        <rect x="22" y="12" width="20" height="44" rx="4" className="fill-muted-foreground/20 stroke-muted-foreground" strokeWidth="2" />
      </g>
      <path d="M38 12l10 8M42 8l9 7" className="stroke-muted-foreground" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function GenericDo() {
  return (
    <svg {...svgProps}>
      <rect x="2" y="2" width="60" height="60" rx="8" className="fill-muted" />
      <path d="M24 24c0-6 3.5-10 8-10s8 4 8 10" className="stroke-primary" strokeWidth="2.5" fill="none" />
      <rect x="16" y="24" width="32" height="26" rx="4" className="fill-primary/25 stroke-primary" strokeWidth="2" />
      <ellipse cx="32" cy="54" rx="14" ry="2" className="fill-foreground/10" />
    </svg>
  );
}

function GenericDont() {
  return (
    <svg {...svgProps}>
      <rect x="2" y="2" width="60" height="60" rx="8" className="fill-muted-foreground/30" />
      <path d="M40 34c0-6 3.5-10 8-10s8 4 8 10" className="stroke-muted-foreground" strokeWidth="2.5" fill="none" />
      <rect x="34" y="34" width="32" height="26" rx="4" className="fill-muted-foreground/40 stroke-muted-foreground" strokeWidth="2" />
      <rect x="8" y="10" width="10" height="14" rx="2" className="fill-muted-foreground/40" />
      <circle cx="16" cy="44" r="6" className="fill-muted-foreground/40" />
    </svg>
  );
}

function illustrations(category: ProductCategory, isHi: boolean) {
  if (category === "clothing") {
    return {
      Do: GarmentDo,
      Dont: GarmentDont,
      doText: isHi ? "पूरा खुला, आगे से" : "Unfolded, front facing",
      dontText: isHi ? "मुड़ा या सिकुड़ा" : "Folded or crumpled",
    };
  }
  if (category === "electronics") {
    return {
      Do: DeviceDo,
      Dont: DeviceDont,
      doText: isHi ? "सीधा, साफ़" : "Straight on, clean",
      dontText: isHi ? "तिरछा, चमक" : "Tilted, with glare",
    };
  }
  return {
    Do: GenericDo,
    Dont: GenericDont,
    doText: isHi ? "पूरा प्रोडक्ट, अच्छी रोशनी" : "Whole product, good light",
    dontText: isHi ? "कटा हुआ, अँधेरा, भीड़" : "Cut off, dark, cluttered",
  };
}

interface PhotoGuideProps {
  category: ProductCategory;
  type: GenType;
  isHi: boolean;
}

/** Collapsible "how to shoot it" tip above the dropzone. Collapsing is remembered per category. */
export function PhotoGuide({ category, type, isHi }: PhotoGuideProps) {
  const [collapsedList, setCollapsedList] = useState<ProductCategory[]>([]);
  useEffect(() => {
    setCollapsedList(readCollapsed());
  }, []);
  const open = !collapsedList.includes(category);

  const toggle = () => {
    const next = open ? [...collapsedList, category] : collapsedList.filter((c) => c !== category);
    setCollapsedList(next);
    writeCollapsed(next);
  };

  const { Do, Dont, doText, dontText } = illustrations(category, isHi);
  const panelId = `photo-guide-${category}`;

  return (
    <div className="rounded-xl border border-border/60 bg-card">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Camera className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="flex-1 text-sm font-bold text-foreground">
          {isHi ? "फ़ोटो कैसे लें" : "How to take the photo"}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div id={panelId} className="flex flex-col gap-3 px-3.5 pb-3.5 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{photoGuideText(category, type, isHi)}</p>
          <div className="flex shrink-0 gap-3">
            <figure className="flex w-24 flex-col items-center gap-1 text-center">
              <div className="relative">
                <Do />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-success text-white">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
              <figcaption className="text-xs leading-tight text-foreground">
                <span className="sr-only">{isHi ? "ऐसे लें: " : "Do: "}</span>
                {doText}
              </figcaption>
            </figure>
            <figure className="flex w-24 flex-col items-center gap-1 text-center">
              <div className="relative">
                <Dont />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-white">
                  <X className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
              <figcaption className="text-xs leading-tight text-muted-foreground">
                <span className="sr-only">{isHi ? "ऐसे नहीं: " : "Don't: "}</span>
                {dontText}
              </figcaption>
            </figure>
          </div>
        </div>
      )}
    </div>
  );
}
