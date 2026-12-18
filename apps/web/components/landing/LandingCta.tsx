"use client";

import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { appLink } from "~/lib/auth-links";
import { trackEvent } from "~/lib/analytics";
import { HERO_COPY, TRUST_POINTS, pick } from "./hero/hero-content";

/** Where the landing page's one primary CTA leads: the generator (through sign-up when signed out). */
export function usePrimaryCtaHref(): string {
  const { isSignedIn } = useUser();
  return appLink("/app/generate", isSignedIn);
}

/** The single primary call to action. Same label and destination everywhere on the page. */
export function PrimaryCta({
  isHi,
  position,
  className = "",
}: {
  isHi: boolean;
  /** Where on the page it sits, for analytics ("hero", "steps", "final", "sticky"...). */
  position: string;
  className?: string;
}) {
  const href = usePrimaryCtaHref();
  return (
    <Button
      asChild
      size="lg"
      className={`h-12 gap-2 rounded-full bg-primary px-6 text-sm font-bold text-white shadow-lg shadow-primary/25 hover:bg-primary/90 ${className}`}
    >
      <Link
        href={href}
        data-cta-position={position}
        onClick={() => trackEvent("landing_cta_clicked", { position, cta: "primary" })}
      >
        {pick(HERO_COPY.ctaPrimary, isHi)}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Button>
  );
}

/** The only secondary CTA: try the product with the bundled sample photo. */
export function SampleCta({ isHi, position, className = "" }: { isHi: boolean; position: string; className?: string }) {
  const { isSignedIn } = useUser();
  return (
    <Button asChild size="lg" variant="outline" className={`h-12 rounded-full bg-card px-6 text-sm font-semibold ${className}`}>
      <Link
        href={appLink("/app/generate?sample=1", isSignedIn)}
        onClick={() => trackEvent("landing_cta_clicked", { position, cta: "sample" })}
      >
        {pick(HERO_COPY.ctaSample, isHi)}
      </Link>
    </Button>
  );
}

/** "3 free credits on sign-up · no card needed" - always shown next to the primary CTA. */
export function FreeNote({ isHi, className = "" }: { isHi: boolean; className?: string }) {
  return <p className={`text-xs font-medium text-muted-foreground sm:text-sm ${className}`}>{pick(HERO_COPY.freeNote, isHi)}</p>;
}

/** Short, true reassurances shown near the primary CTA. */
export function TrustStrip({ isHi, className = "" }: { isHi: boolean; className?: string }) {
  return (
    <ul
      className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground ${className}`}
      aria-label={isHi ? "भरोसे की बातें" : "Why sellers trust Peshkar"}
    >
      {TRUST_POINTS.map((point) => (
        <li key={point.en} className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
          {pick(point, isHi)}
        </li>
      ))}
    </ul>
  );
}
