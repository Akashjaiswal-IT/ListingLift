"use client";

import { useState } from "react";
import { Camera, Share2, Sparkles } from "lucide-react";
import { trackEvent } from "~/lib/analytics";
import { BeforeAfterSlider } from "./BeforeAfterSlider";
import { CATEGORY_EXAMPLES, pickCopy } from "./examples";
import { FreeNote, PrimaryCta } from "./LandingCta";
import { HERO_COPY, HOW_STEPS } from "./hero/hero-content";

const STEP_ICONS = [Camera, Sparkles, Share2] as const;

/**
 * "See the difference" and "How it works" in one compact section: a capped before/after viewer
 * (switchable by category) next to three short steps and the primary CTA.
 */
export function SeeItWorks({ isHi }: { isHi: boolean }) {
  const [categoryId, setCategoryId] = useState(CATEGORY_EXAMPLES[0]!.id);
  const example = CATEGORY_EXAMPLES.find((e) => e.id === categoryId) ?? CATEGORY_EXAMPLES[0]!;
  const original = example.originals.find((o) => o.src === example.compare.before) ?? example.originals[0]!;
  const result = example.results.find((r) => r.src === example.compare.after) ?? example.results[0]!;

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="container mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16"
    >
      <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Before / after, switchable by category */}
        <div className="mx-auto w-full max-w-[420px] space-y-3">
          <div role="tablist" aria-label={isHi ? "कैटेगरी" : "Category"} className="flex flex-wrap justify-center gap-2">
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
                    trackEvent("landing_category_selected", { category: ex.id, section: "see_it" });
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
          <BeforeAfterSlider
            key={example.id}
            beforeImage={example.compare.before}
            afterImage={example.compare.after}
            beforeLabel={pickCopy(original.label, isHi)}
            afterLabel={pickCopy(result.label, isHi)}
            beforeSubtitle={pickCopy(example.product, isHi)}
            afterSubtitle={isHi ? "Peshkar से बनी" : "Made by Peshkar"}
            aspectClassName="aspect-square"
            beforeObjectPosition={example.compare.beforePosition}
          />
        </div>

        {/* How it works */}
        <div className="space-y-6">
          <div>
            <h2 id="how-it-works-title" className="font-serif text-2xl font-black tracking-tight sm:text-3xl">
              {pickCopy(HERO_COPY.differenceTitle, isHi)}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{pickCopy(HERO_COPY.differenceSubtitle, isHi)}</p>
          </div>

          <ol className="space-y-4">
            {HOW_STEPS.map((step, i) => {
              const Icon = STEP_ICONS[i]!;
              return (
                <li key={step.title.en} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-primary-foreground shadow-sm">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      {pickCopy(step.title, isHi)}
                    </h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{pickCopy(step.body, isHi)}</p>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="space-y-2">
            <PrimaryCta isHi={isHi} position="how_it_works" />
            <FreeNote isHi={isHi} />
          </div>
        </div>
      </div>
    </section>
  );
}
