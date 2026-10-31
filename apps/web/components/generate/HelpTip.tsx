"use client";

import { HelpCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";

/** A small "?" button that explains an option in one sentence. Tap-friendly (popover, not hover). */
export function HelpTip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          // Inside a <label>: don't toggle the checkbox when asking for help.
          onClick={(e) => e.stopPropagation()}
          className="-m-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" className="max-w-[min(18rem,calc(100vw-2rem))] text-sm leading-relaxed">
        {children}
      </PopoverContent>
    </Popover>
  );
}
