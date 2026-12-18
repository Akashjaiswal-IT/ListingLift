"use client";

import { useEffect, useState, type RefObject } from "react";
import { PrimaryCta } from "./LandingCta";

/**
 * Phone-only bar with the primary CTA. It appears once the hero's CTA has scrolled out of view and
 * hides again when the final CTA section (and the footer after it) comes into view, so it never
 * covers the footer or doubles up with another CTA.
 */
export function StickyMobileCta({ isHi, hideWhenVisible }: { isHi: boolean; hideWhenVisible: RefObject<HTMLElement | null> }) {
  const [heroCtaGone, setHeroCtaGone] = useState(false);
  const [endReached, setEndReached] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observers: IntersectionObserver[] = [];

    const heroCta = document.querySelector('[data-cta-position="hero"]');
    if (heroCta) {
      const io = new IntersectionObserver(([entry]) => {
        // Gone = scrolled ABOVE the viewport (not merely below it before the page loads).
        if (entry) setHeroCtaGone(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      });
      io.observe(heroCta);
      observers.push(io);
    }

    const end = hideWhenVisible.current;
    if (end) {
      const io = new IntersectionObserver(([entry]) => {
        if (entry) setEndReached(entry.isIntersecting || entry.boundingClientRect.top < 0);
      });
      io.observe(end);
      observers.push(io);
    }

    return () => observers.forEach((io) => io.disconnect());
  }, [hideWhenVisible]);

  const show = heroCtaGone && !endReached;

  return (
    <div
      aria-hidden={!show}
      inert={!show}
      className={`md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pt-2.5 backdrop-blur-md pb-[max(0.625rem,env(safe-area-inset-bottom))] transition-transform duration-200 ${
        show ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <PrimaryCta isHi={isHi} position="sticky" className="w-full" />
    </div>
  );
}
