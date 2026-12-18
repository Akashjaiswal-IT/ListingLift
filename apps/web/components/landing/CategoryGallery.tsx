"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { trackEvent } from "~/lib/analytics";
import { CATEGORY_EXAMPLES, pickCopy, type ExampleShot } from "./examples";
import { FreeNote, PrimaryCta } from "./LandingCta";

/** One square tile. The image is absolutely positioned so the tile's aspect ratio always wins. */
function Shot({ shot, isHi, tone }: { shot: ExampleShot; isHi: boolean; tone: "original" | "result" }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="relative aspect-square min-h-0 bg-muted">
        <img
          src={shot.src}
          alt={pickCopy(shot.alt, isHi)}
          width={shot.width}
          height={shot.height}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          style={shot.objectPosition ? { objectPosition: shot.objectPosition } : undefined}
        />
      </div>
      <figcaption
        className={`px-2.5 py-1.5 text-[11px] font-semibold leading-tight ${
          tone === "original" ? "text-muted-foreground" : "text-foreground"
        }`}
      >
        {pickCopy(shot.label, isHi)}
      </figcaption>
    </figure>
  );
}

/** Full kits made by Peshkar, one category at a time: the seller's phone photos next to every result. */
export function CategoryGallery({ isHi }: { isHi: boolean }) {
  const [categoryId, setCategoryId] = useState(CATEGORY_EXAMPLES[0]!.id);
  const example = CATEGORY_EXAMPLES.find((e) => e.id === categoryId) ?? CATEGORY_EXAMPLES[0]!;

  return (
    <section
      aria-labelledby="examples-title"
      className="container mx-auto max-w-6xl space-y-6 border-t border-border/40 px-4 py-12 sm:px-6 sm:py-16"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="examples-title" className="font-serif text-2xl font-black tracking-tight sm:text-3xl">
            {isHi ? "पूरी किट, असली फ़ोटो से" : "Full kits from real phone photos"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isHi
              ? "बाईं ओर सेलर की फ़ोन फ़ोटो, दाईं ओर Peshkar ने जो बनाया।"
              : "The seller's phone photos on the left, everything Peshkar made on the right."}
          </p>
        </div>
        <div role="tablist" aria-label={isHi ? "कैटेगरी" : "Category"} className="flex flex-wrap gap-2">
          {CATEGORY_EXAMPLES.map((ex) => {
            const active = ex.id === example.id;
            return (
              <button
                key={ex.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (active) return;
                  setCategoryId(ex.id);
                  trackEvent("landing_category_selected", { category: ex.id, section: "gallery" });
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                  active ? "bg-primary text-primary-foreground shadow-xs" : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {pickCopy(ex.chip, isHi)}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-sm font-bold text-foreground">{pickCopy(example.product, isHi)}</p>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,3fr)]">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
          {example.originals.map((shot) => (
            <Shot key={shot.src} shot={shot} isHi={isHi} tone="original" />
          ))}
        </div>
        <div className="hidden self-center md:block" aria-hidden="true">
          <ArrowRight className="h-6 w-6 text-primary" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {example.results.map((shot) => (
            <Shot key={shot.src} shot={shot} isHi={isHi} tone="result" />
          ))}
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 pt-2">
        <PrimaryCta isHi={isHi} position="gallery" />
        <FreeNote isHi={isHi} />
      </div>
    </section>
  );
}
