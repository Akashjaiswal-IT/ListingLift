"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Percent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { Card, CardContent } from "~/components/ui/card";
import { trpc } from "~/trpc/client";
import { saleMarginTable, MIN_SAFE_PER_CREDIT_RUPEES } from "~/lib/sale-margin";

/** Date -> value for <input type="datetime-local"> in the admin's own time zone. */
function toLocalInput(d?: Date | string | null): string {
  if (!d) return "";
  const date = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Admin: the one site-wide percentage sale. The table shows what the chosen percentage does to
 * every pack; anything under ₹12/credit is flagged, but saving is never blocked (owner's choice).
 */
export function OffersTab() {
  const utils = trpc.useUtils();
  const saleQuery = trpc.admin.getSale.useQuery();
  const packsQuery = trpc.credits.getPacks.useQuery();
  const setSale = trpc.admin.setSale.useMutation();

  const [percent, setPercent] = useState("10");
  const [enabled, setEnabled] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  // Load the saved sale into the form once it arrives.
  useEffect(() => {
    const sale = saleQuery.data?.sale;
    if (!sale) return;
    setPercent(String(sale.percent));
    setEnabled(sale.enabled);
    setStartsAt(toLocalInput(sale.startsAt));
    setEndsAt(toLocalInput(sale.endsAt));
  }, [saleQuery.data]);

  const pct = Number(percent);
  const pctValid = Number.isInteger(pct) && pct >= 1 && pct <= 95;
  const rows = useMemo(
    () => (pctValid && packsQuery.data ? saleMarginTable(packsQuery.data.packs, pct) : []),
    [pct, pctValid, packsQuery.data]
  );
  const unsafe = rows.filter((r) => r.belowSafe);

  const save = async (nextEnabled = enabled) => {
    if (!pctValid) return toast.error("Percentage must be a whole number from 1 to 95");
    try {
      await setSale.mutateAsync({
        percent: pct,
        enabled: nextEnabled,
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null,
      });
      setEnabled(nextEnabled);
      toast.success(nextEnabled ? `Sale saved: ${pct}% off` : "Sale switched off");
      await Promise.all([utils.admin.getSale.invalidate(), utils.credits.getPacks.invalidate()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save the sale");
    }
  };

  const status = saleQuery.data?.inEffect
    ? { label: `Live: ${saleQuery.data.sale?.percent}% off`, className: "bg-emerald-600 text-white" }
    : saleQuery.data?.sale?.enabled
    ? { label: "Scheduled / outside its window", className: "bg-amber-500 text-white" }
    : { label: "No sale running", className: "bg-muted text-muted-foreground" };

  return (
    <div className="space-y-4">
      <Card className="border-border/60">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Percent className="h-4 w-4 text-indigo-400" /> Site-wide sale (all packs and top-ups)
            </div>
            <Badge className={`text-xs font-bold ${status.className}`}>{status.label}</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_2fr_2fr_auto] items-end">
            <label className="space-y-1 text-xs font-semibold text-muted-foreground">
              Percent off (1–95)
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={95}
                step={1}
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
                className="h-9 text-xs"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-muted-foreground">
              Starts (optional)
              <Input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="h-9 text-xs"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-muted-foreground">
              Ends (optional)
              <Input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="h-9 text-xs"
              />
            </label>
            <label className="flex items-center gap-2 h-9 text-xs font-semibold">
              <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Sale on" />
              {enabled ? "On" : "Off"}
            </label>
          </div>

          {unsafe.length > 0 && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <span>
                At {pct}% off, {unsafe.map((r) => `${r.id} (${inr(r.perCreditRupees)}/credit)`).join(", ")}{" "}
                {unsafe.length === 1 ? "drops" : "drop"} below ₹{MIN_SAFE_PER_CREDIT_RUPEES} per credit — heavy users could cost more than they pay.
                You can still save.
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => save()}
              disabled={setSale.isPending}
              className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              {setSale.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save sale"}
            </Button>
            {saleQuery.data?.sale?.enabled && (
              <Button variant="outline" onClick={() => save(false)} disabled={setSale.isPending} className="h-9 text-xs font-bold">
                Switch off now
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="rounded-xl border border-border/60 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-muted/40 text-muted-foreground uppercase font-bold text-xs border-b border-border/40">
            <tr>
              <th className="p-3">Pack</th>
              <th className="p-3">Credits</th>
              <th className="p-3">Normal price</th>
              <th className="p-3">At {pctValid ? `${pct}%` : "?"} off</th>
              <th className="p-3">Per credit</th>
              <th className="p-3">Worst-case margin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {rows.map((r) => (
              <tr key={r.id} className={r.belowSafe ? "bg-amber-500/10" : undefined}>
                <td className="p-3 font-semibold">{r.id}</td>
                <td className="p-3">{r.credits}</td>
                <td className="p-3 text-muted-foreground">{inr(r.listRupees)}</td>
                <td className="p-3 font-bold">{inr(r.saleRupees)}</td>
                <td className={`p-3 ${r.belowSafe ? "font-bold text-amber-500" : ""}`}>{inr(r.perCreditRupees)}</td>
                <td className={`p-3 font-bold ${r.worstMargin < 0 ? "text-rose-500" : r.belowSafe ? "text-amber-500" : "text-emerald-500"}`}>
                  {(r.worstMargin * 100).toFixed(0)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Worst case assumes every image needs a second AI attempt (~₹11 of AI per credit) plus Razorpay&apos;s 2.36% fee, before GST.
      </p>
    </div>
  );
}
