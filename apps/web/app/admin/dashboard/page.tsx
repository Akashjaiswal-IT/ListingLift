"use client";

import { useState } from "react";
import {
  Shield,
  Users,
  Layers,
  Coins,
  DollarSign,
  RotateCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
  Percent,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Card, CardContent } from "~/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "~/components/ui/dialog";
import { trpc } from "~/trpc/client";
import { toast } from "sonner";
import { OffersTab } from "~/components/admin/OffersTab";
import { AdminImage, JobDetailDialog } from "~/components/admin/JobDetailDialog";

export default function AdminDashboardPage() {
  const statsQuery = trpc.admin.getStats.useQuery();
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const usersQuery = trpc.admin.getUsers.useQuery({ page: userPage, limit: 20, search: userSearch });
  const [jobStatus, setJobStatus] = useState<any>(undefined);
  const jobsQuery = trpc.admin.getJobs.useQuery({ page: 1, limit: 20, status: jobStatus });
  const [openJobId, setOpenJobId] = useState<string | null>(null);

  const adjustCreditsMutation = trpc.admin.adjustCredits.useMutation();
  const retryJobMutation = trpc.admin.retryJob.useMutation();
  const grantByEmailMutation = trpc.admin.grantCreditsByEmail.useMutation();

  // Grant-by-email form state
  const [grantEmail, setGrantEmail] = useState("");
  const [grantAmount, setGrantAmount] = useState("");
  const [grantReason, setGrantReason] = useState("");

  const handleGrantByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = grantEmail.trim();
    const reason = grantReason.trim();
    const amount = Number(grantAmount);
    if (!email) return toast.error("Enter the user's email");
    if (!Number.isInteger(amount) || amount < 1) return toast.error("Amount must be a whole number of at least 1");
    if (!reason) return toast.error("A reason is required");
    try {
      const res = await grantByEmailMutation.mutateAsync({ email, amount, reason });
      toast.success(`Granted ${amount} credits to ${res.fullName || res.email}. New balance: ${res.newBalance}`);
      setGrantEmail("");
      setGrantAmount("");
      setGrantReason("");
      usersQuery.refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to grant credits");
    }
  };

  // Credit adjustment state
  const [adjustTarget, setAdjustTarget] = useState<any>(null);
  const [adjustAmount, setAdjustAmount] = useState<string>("10");
  const [adjustReason, setAdjustReason] = useState<string>("Manual admin courtesy credits");
  const [isAdjusting, setIsAdjusting] = useState(false);

  const handleAdjustCredits = async () => {
    if (!adjustTarget || !adjustAmount) return;
    setIsAdjusting(true);
    try {
      await adjustCreditsMutation.mutateAsync({
        userId: String(adjustTarget._id),
        amount: parseInt(adjustAmount, 10),
        reason: adjustReason,
      });
      toast.success(`Successfully adjusted credits for ${adjustTarget.fullName}`);
      setAdjustTarget(null);
      usersQuery.refetch();
      statsQuery.refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to adjust credits");
    } finally {
      setIsAdjusting(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await retryJobMutation.mutateAsync({ listingObjectId: jobId });
      toast.success("Job re-enqueued to BullMQ worker");
      jobsQuery.refetch();
    } catch (err: any) {
      toast.error(err.message || "Failed to retry job");
    }
  };

  const stats = statsQuery.data;

  return (
    <div className="container mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex items-center justify-between border-b border-border/40 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <Badge className="bg-rose-600 text-white font-bold text-xs">Restricted Area</Badge>
          </div>
          <h1 className="text-3xl font-black tracking-tight mt-1 flex items-center gap-2">
            <Shield className="h-6 w-6 text-indigo-400" />
            Peshkar AI Admin Console
          </h1>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <Card className="border-border/60">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Total Users</span>
            <div className="text-3xl font-black mt-1">{stats?.totalUsers ?? "..."}</div>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Paid Users</span>
            <div className="text-3xl font-black mt-1">{stats?.paidUsers ?? "..."}</div>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Total Listings</span>
            <div className="text-3xl font-black mt-1">{stats?.totalListings ?? "..."}</div>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Total Revenue</span>
            <div className="text-3xl font-black text-emerald-400 mt-1">₹{stats?.revenueRupees?.toLocaleString() ?? 0}</div>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Revenue (Last 30 Days)</span>
            <div className="text-3xl font-black text-emerald-400 mt-1">₹{stats?.revenueLast30DaysRupees?.toLocaleString() ?? 0}</div>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Estimated Profit</span>
            <div className="text-3xl font-black text-indigo-400 mt-1">₹{stats?.estimatedProfitRupees?.toLocaleString() ?? 0}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="users" className="space-y-6">
        <TabsList className="grid grid-cols-3 max-w-md">
          <TabsTrigger value="users" className="gap-1.5 text-xs font-bold">
            <Users className="h-3.5 w-3.5" /> Users
          </TabsTrigger>
          <TabsTrigger value="jobs" className="gap-1.5 text-xs font-bold">
            <Layers className="h-3.5 w-3.5" /> Job Queue
          </TabsTrigger>
          <TabsTrigger value="offers" className="gap-1.5 text-xs font-bold">
            <Percent className="h-3.5 w-3.5" /> Offers
          </TabsTrigger>
        </TabsList>

        {/* USERS TAB */}
        <TabsContent value="users" className="space-y-4">
          <Card className="border-border/60">
            <CardContent className="p-4">
              <form onSubmit={handleGrantByEmail} className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Coins className="h-4 w-4 text-amber-400" /> Grant credits by email
                </div>
                <div className="grid gap-3 sm:grid-cols-[2fr_1fr_3fr_auto]">
                  <Input
                    type="email"
                    placeholder="user@example.com"
                    value={grantEmail}
                    onChange={(e) => setGrantEmail(e.target.value)}
                    className="h-9 text-xs"
                    aria-label="User email"
                    required
                  />
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    placeholder="Credits"
                    value={grantAmount}
                    onChange={(e) => setGrantAmount(e.target.value)}
                    className="h-9 text-xs"
                    aria-label="Credits to grant"
                    required
                  />
                  <Input
                    placeholder="Reason (required, saved in the ledger)"
                    value={grantReason}
                    onChange={(e) => setGrantReason(e.target.value)}
                    className="h-9 text-xs"
                    aria-label="Reason"
                    maxLength={300}
                    required
                  />
                  <Button
                    type="submit"
                    disabled={grantByEmailMutation.isPending}
                    className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    {grantByEmailMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Grant credits"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, store..."
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUserPage(1);
                }}
                className="pl-9 h-9 text-xs"
              />
            </div>
          </div>

          <div className="rounded-xl border border-border/60 overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/40 text-muted-foreground uppercase font-bold text-xs border-b border-border/40">
                <tr>
                  <th className="p-3">User</th>
                  <th className="p-3">Store Name</th>
                  <th className="p-3">Credits</th>
                  <th className="p-3">Joined</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {(usersQuery.data?.users || []).map((u: any) => (
                  <tr key={u._id} className="hover:bg-muted/20">
                    <td className="p-3 font-semibold">
                      <div>{u.fullName}</div>
                      <div className="text-xs text-muted-foreground font-normal">{u.email}</div>
                    </td>
                    <td className="p-3 text-muted-foreground">{u.storeName || "—"}</td>
                    <td className="p-3 font-bold text-amber-400">{u.creditBalance}</td>
                    <td className="p-3 text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setAdjustTarget(u);
                          setAdjustAmount("10");
                        }}
                        className="h-7 text-xs font-semibold"
                      >
                        Adjust Credits
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {usersQuery.data
                ? `${usersQuery.data.total} user${usersQuery.data.total === 1 ? "" : "s"} · page ${usersQuery.data.page} of ${Math.max(1, usersQuery.data.totalPages)}`
                : "Loading..."}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={userPage <= 1 || usersQuery.isFetching}
                onClick={() => setUserPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={!usersQuery.data || userPage >= usersQuery.data.totalPages || usersQuery.isFetching}
                onClick={() => setUserPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </TabsContent>

        {/* JOBS TAB */}
        <TabsContent value="jobs" className="space-y-4">
          <div className="rounded-xl border border-border/60 overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/40 text-muted-foreground uppercase font-bold text-xs border-b border-border/40">
                <tr>
                  <th className="p-3">Photo → Result</th>
                  <th className="p-3">Product Title</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Credits</th>
                  <th className="p-3">Retries</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {(jobsQuery.data?.jobs || []).map((job: any) => (
                  <tr key={job._id} className="hover:bg-muted/20">
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => setOpenJobId(String(job._id))}
                        className="flex items-center gap-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Open job ${job.userTitle || "Untitled"}`}
                      >
                        <AdminImage url={job.originalThumbUrl} alt="Original" className="h-10 w-10" />
                        <span className="text-muted-foreground">→</span>
                        <AdminImage url={job.resultThumbUrl} alt="Result" className="h-10 w-10" />
                      </button>
                    </td>
                    <td className="p-3 font-semibold max-w-[200px] truncate">
                      {job.userTitle || "Untitled"}
                    </td>
                    <td className="p-3 text-muted-foreground capitalize">
                      {job.type?.replace("_", " ")}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant={
                          job.status === "completed"
                            ? "default"
                            : job.status === "failed"
                            ? "destructive"
                            : "secondary"
                        }
                        className="capitalize text-xs"
                      >
                        {job.status}
                      </Badge>
                    </td>
                    <td className="p-3">{job.creditsCharged}</td>
                    <td className="p-3">{job.retryCount || 0}</td>
                    <td className="p-3 text-right space-x-2 whitespace-nowrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOpenJobId(String(job._id))}
                        className="h-7 text-xs font-semibold"
                      >
                        View
                      </Button>
                      {job.status === "failed" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRetryJob(String(job._id))}
                          className="h-7 text-xs font-semibold gap-1 text-indigo-400"
                        >
                          <RotateCw className="h-3 w-3" /> Retry
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
        {/* OFFERS TAB */}
        <TabsContent value="offers">
          <OffersTab />
        </TabsContent>
      </Tabs>

      <JobDetailDialog listingId={openJobId} onClose={() => setOpenJobId(null)} />

      {/* Credit Adjustment Modal */}
      <Dialog open={!!adjustTarget} onOpenChange={() => setAdjustTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust Credits for {adjustTarget?.fullName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">
                Amount (positive to add, negative to deduct)
              </label>
              <Input
                type="number"
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">Reason</label>
              <Input
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleAdjustCredits}
              disabled={isAdjusting}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
            >
              {isAdjusting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Adjustment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
