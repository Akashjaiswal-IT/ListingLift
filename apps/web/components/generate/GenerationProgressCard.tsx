"use client";

import { Sparkles, CheckCircle2, Loader2, XCircle, Circle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Card } from "~/components/ui/card";
import { getStepStates } from "~/lib/generation-steps";
import { friendlyGenerationError } from "~/lib/generation-status";

export interface GenerationProgressInfo {
  generationStage?: string | null;
  /** User-safe failure code from generate.getStatus ("busy" | "photo_unreadable" | "no_product_found" | "generation_failed"). */
  errorCode?: string | null;
  /** @deprecated no longer sent by the server and never rendered (raw text stays internal). */
  errorMessage?: string | null;
  retryCount?: number | null;
  maxAttempts?: number | null;
  creditsRefunded?: boolean | null;
  creditsCharged?: number | null;
}

interface GenerationProgressCardProps {
  isHi: boolean;
  status: string;
  info?: GenerationProgressInfo;
  /** User-safe failure code; takes precedence over info.errorCode. */
  errorCode?: string | null;
  /** @deprecated ignored: raw error text is never shown to sellers. */
  errorMessage?: string | null;
  isRetrying?: boolean;
  onRetry: () => void;
  onEditDetails: () => void;
}

/** Step 3 "Studio Photos & Cards" card: real stage progress and a failure state with retry. */
export function GenerationProgressCard({
  isHi,
  status,
  info,
  errorCode,
  isRetrying = false,
  onRetry,
  onEditDetails,
}: GenerationProgressCardProps) {
  const stepStates = getStepStates(status, info?.generationStage);
  const refundedCredits = info?.creditsRefunded ? info.creditsCharged ?? 0 : 0;
  const failureCode = errorCode ?? info?.errorCode ?? null;

  return (
    <Card className="border-border/60 bg-card p-5 space-y-5">
      <div className="flex items-center justify-between border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="font-bold text-sm text-foreground">
            {isHi ? "स्टूडियो फ़ोटो और कार्ड्स" : "Studio Photos & Cards"}
          </span>
        </div>
        <Badge
          variant={status === "failed" ? "destructive" : "secondary"}
          className={`capitalize text-xs ${
            status === "completed"
              ? "bg-success/10 text-success border-success/30"
              : ""
          }`}
        >
          {status === "completed"
            ? isHi ? "पूर्ण" : "Done"
            : status === "failed"
            ? isHi ? "असफल" : "Failed"
            : status === "queued"
            ? isHi ? "कतार में" : "In queue"
            : isHi ? "प्रगति पर" : "In progress"}
        </Badge>
      </div>

      {status === "queued" && !!info?.retryCount && info.retryCount > 0 && (
        <p className="text-xs text-muted-foreground -mt-2">
          {isHi
            ? `फिर से कोशिश हो रही है (प्रयास ${info.retryCount + 1}/${info.maxAttempts})…`
            : `Retrying (attempt ${info.retryCount + 1} of ${info.maxAttempts})…`}
        </p>
      )}

      <div className="space-y-4 text-sm" aria-live="polite">
        {[
          isHi ? "फ़ोटो साफ़ करना और सीधा करना" : "Cleaning up your photo",
          isHi ? "प्रोडक्ट को समझना" : "Understanding your product",
          isHi ? "स्टूडियो फ़ोटो बनाना" : "Creating studio photos",
          isHi ? "व्हाट्सएप और इंस्टाग्राम कार्ड बनाना" : "Making WhatsApp & Instagram cards",
        ].map((label, idx) => {
          const state = stepStates[idx]!;
          return (
            <div key={idx} className="flex items-center justify-between">
              <span className={state === "failed" ? "text-destructive font-medium" : state === "active" ? "text-foreground font-semibold" : "text-muted-foreground"}>
                {label}
              </span>
              {state === "done" && <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />}
              {state === "active" && <Loader2 className="h-4 w-4 text-primary animate-spin" aria-hidden="true" />}
              {state === "failed" && <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />}
              {state === "pending" && <Circle className="h-4 w-4 text-muted-foreground/40" aria-hidden="true" />}
              <span className="sr-only">
                {state === "done"
                  ? isHi ? "पूर्ण" : "Done"
                  : state === "active"
                  ? isHi ? "प्रगति पर" : "In progress"
                  : state === "failed"
                  ? isHi ? "असफल" : "Failed"
                  : isHi ? "शुरू नहीं हुआ" : "Not started"}
              </span>
            </div>
          );
        })}
      </div>

      {status === "failed" && (
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-3 text-sm">
          <p className="font-semibold text-destructive">
            {isHi ? "स्टूडियो फ़ोटो नहीं बन सकीं।" : "Studio photos couldn't be created."}
          </p>
          <p className="text-foreground">{friendlyGenerationError(failureCode, isHi)}</p>
          {/* Money first: say clearly what happened to the credits */}
          <p className="font-semibold text-foreground">
            {info?.creditsRefunded
              ? isHi
                ? `${info.creditsCharged} क्रेडिट्स आपके बैलेंस में वापस कर दिए गए हैं।`
                : `${info.creditsCharged} credits were refunded to your balance.`
              : isHi
              ? "हम आपका रिफंड प्रोसेस कर रहे हैं — अगर वह न दिखे तो सपोर्ट से संपर्क करें।"
              : "We're processing your refund — contact support if it doesn't appear."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={onRetry} disabled={isRetrying}>
              {isRetrying
                ? isHi ? "फिर से शुरू हो रहा है…" : "Retrying…"
                : refundedCredits > 0
                ? isHi
                  ? `फिर से कोशिश करें (${refundedCredits} क्रेडिट्स)`
                  : `Try again (${refundedCredits} credits)`
                : isHi ? "फिर से कोशिश करें" : "Try again"}
            </Button>
            <Button size="sm" variant="outline" onClick={onEditDetails} disabled={isRetrying}>
              {isHi ? "विवरण बदलें" : "Edit details"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
