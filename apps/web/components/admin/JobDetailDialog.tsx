"use client";

import { useState } from "react";
import { Download, ImageOff, Loader2 } from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { trpc } from "~/trpc/client";

/**
 * An admin image tile. Signed links are made fresh each time; if the file itself is gone
 * (e.g. deleted with the seller's account) the image errors and we show "file missing".
 */
export function AdminImage({
  url,
  alt,
  className = "",
  onOpen,
}: {
  url: string | null;
  alt: string;
  className?: string;
  onOpen?: () => void;
}) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/40 text-[10px] text-muted-foreground ${className}`}
      >
        <ImageOff className="h-4 w-4" aria-hidden="true" />
        {url ? "file missing" : "none"}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed R2 links, not optimisable
    <img
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => setBroken(true)}
      onClick={onOpen}
      className={`rounded-lg border border-border object-cover bg-muted ${onOpen ? "cursor-zoom-in" : ""} ${className}`}
    />
  );
}

const shotLabel = (v: string) => v.replace(/_/g, " ");

/** Admin: everything that went into and came out of one generation job. Read-only. */
export function JobDetailDialog({ listingId, onClose }: { listingId: string | null; onClose: () => void }) {
  const detail = trpc.admin.getJobDetail.useQuery(
    { listingObjectId: listingId ?? "" },
    { enabled: !!listingId, staleTime: 50 * 60 * 1000 } // links last 1 hour
  );
  const [zoom, setZoom] = useState<{ url: string; label: string } | null>(null);
  const job = detail.data;

  // Stored order: a re-edit appends its new version at the end; replaced ones keep their "replaced" badge.
  const generated = job?.generated ?? [];

  return (
    <>
      <Dialog open={!!listingId} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base">{job?.title ?? "Job"}</DialogTitle>
          </DialogHeader>

          {detail.isLoading ? (
            <div className="flex items-center gap-2 py-10 justify-center text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading job…
            </div>
          ) : detail.isError || !job ? (
            <p className="text-sm text-destructive py-6">{detail.error?.message || "Couldn't load this job."}</p>
          ) : (
            <div className="space-y-6 text-xs">
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-border/60 p-3">
                <div>
                  <dt className="text-muted-foreground">Seller</dt>
                  <dd className="font-semibold break-all">
                    {job.seller ? `${job.seller.fullName} · ${job.seller.email}` : "deleted account"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Type · category</dt>
                  <dd className="font-semibold capitalize">
                    {job.type.replace("_", " ")} · {job.category}
                    {job.qualityMode === "pro" ? " · Pro" : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Status · credits</dt>
                  <dd className="font-semibold capitalize">
                    {job.status} · {job.creditsCharged}
                    {job.creditsRefunded ? " (refunded)" : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="font-semibold">{new Date(job.createdAt).toLocaleString("en-IN")}</dd>
                </div>
                {job.errorMessage && (
                  <div className="col-span-2 sm:col-span-4">
                    <dt className="text-muted-foreground">Error {job.errorCode ? `(${job.errorCode})` : ""}</dt>
                    <dd className="font-mono text-destructive break-words">{job.errorMessage}</dd>
                  </div>
                )}
              </dl>

              <section className="space-y-2">
                <h3 className="font-bold text-sm">Original photos ({job.originals.length})</h3>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                  {job.originals.map((img, i) => (
                    <AdminImage
                      key={i}
                      url={img.url}
                      alt={img.fileName || `Original ${i + 1}`}
                      className="aspect-square w-full"
                      onOpen={img.url ? () => setZoom({ url: img.url!, label: img.fileName || `Original ${i + 1}` }) : undefined}
                    />
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="font-bold text-sm">Generated images ({generated.length})</h3>
                {generated.length === 0 ? (
                  <p className="text-muted-foreground">No images were produced.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {generated.map((img) => (
                      <figure key={img.id} className={`space-y-1 ${img.isLatest ? "" : "opacity-70"}`}>
                        <AdminImage
                          url={img.url}
                          alt={shotLabel(img.variationType)}
                          className="aspect-square w-full"
                          onOpen={img.url ? () => setZoom({ url: img.url!, label: shotLabel(img.variationType) }) : undefined}
                        />
                        <figcaption className="space-y-1">
                          <div className="flex flex-wrap gap-1">
                            <Badge variant={img.isLatest ? "default" : "secondary"} className="text-[10px]">
                              {img.isLatest ? "current" : "replaced"}
                            </Badge>
                            {img.fidelityStatus && (
                              <Badge
                                variant={img.fidelityStatus === "issues" ? "destructive" : "outline"}
                                className="text-[10px]"
                              >
                                {img.fidelityStatus.replace("_", " ")}
                              </Badge>
                            )}
                          </div>
                          <div className="capitalize font-semibold">{shotLabel(img.variationType)}</div>
                          {img.fidelityIssues.length > 0 && (
                            <ul className="list-disc pl-4 text-destructive">
                              {img.fidelityIssues.map((issue: string) => (
                                <li key={issue}>{issue}</li>
                              ))}
                            </ul>
                          )}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </section>

              {job.cards.length > 0 && (
                <section className="space-y-2">
                  <h3 className="font-bold text-sm">Social cards</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {job.cards.map((card) => (
                      <figure key={card.kind} className="space-y-1">
                        <AdminImage
                          url={card.url}
                          alt={card.label}
                          className="w-full max-h-64 object-contain"
                          onOpen={card.url ? () => setZoom({ url: card.url!, label: card.label }) : undefined}
                        />
                        <figcaption className="font-semibold">{card.label}</figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Full-size view */}
      <Dialog open={!!zoom} onOpenChange={(open) => !open && setZoom(null)}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle className="text-sm capitalize">{zoom?.label}</DialogTitle>
          </DialogHeader>
          {zoom && (
            <div className="space-y-3">
              <AdminImage url={zoom.url} alt={zoom.label} className="w-full max-h-[75dvh] object-contain" />
              <Button asChild variant="outline" size="sm" className="gap-2 text-xs">
                {/* The signed link already asks the browser to download (Content-Disposition: attachment). */}
                <a href={zoom.url} download>
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
