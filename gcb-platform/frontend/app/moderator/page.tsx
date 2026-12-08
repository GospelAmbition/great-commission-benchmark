"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import { apiClient } from "@/lib/api";
import { useUserProfile } from "@/lib/useUserProfile";
import { toast } from "sonner";

export default function ModeratorDashboardPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const user = session?.user;
  const userLoading = status === "loading";
  const { canModerate, canAdmin, isAdmin, loading: profileLoading } = useUserProfile();
  const [communityQueue, setCommunityQueue] = useState<any[]>([]);
  const [sponsorshipQueue, setSponsorshipQueue] = useState<any[]>([]);
  const [automatedQueue, setAutomatedQueue] = useState<any[]>([]);
  const [automatedQueueTotal, setAutomatedQueueTotal] = useState(0);
  const [automatedHistory, setAutomatedHistory] = useState<any[]>([]);
  const [automatedHistoryTotal, setAutomatedHistoryTotal] = useState(0);
  const [automatedSubTab, setAutomatedSubTab] = useState<"queue" | "history">("queue");
  const [stats, setStats] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modelItems, setModelItems] = useState<Array<{ id: string; model_id: string; name: string; provider: string; is_active: boolean; test_run_count: number; created_at: string | null }>>([]);
  const [modelTotal, setModelTotal] = useState(0);
  const [modelsFilter, setModelsFilter] = useState<"active" | "archived" | "all">("active");
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelActionId, setModelActionId] = useState<string | null>(null);

  const loadModels = useCallback(async () => {
    setModelsLoading(true);
    try {
      const data = await apiClient.getModeratorModels({
        archived: modelsFilter === "active" ? false : modelsFilter === "archived" ? true : undefined,
        limit: 50,
        offset: 0,
      });
      setModelItems(data.items);
      setModelTotal(data.total);
    } catch (e) {
      console.error("Failed to load models:", e);
      toast.error("Failed to load models");
    } finally {
      setModelsLoading(false);
    }
  }, [modelsFilter]);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [communityData, sponsorshipData, automatedQueueData, automatedHistoryData, statsData, historyData] = await Promise.all([
        apiClient.getCommunitySubmissionQueue().catch(() => ({ items: [], total: 0 })),
        apiClient.getSponsorshipQueue().catch(() => ({ items: [], total: 0 })),
        apiClient.getAutomatedTestRuns({ listType: "queue", limit: 100 }).catch(() => ({ items: [], total: 0 })),
        apiClient.getAutomatedTestRuns({ listType: "history", limit: 100 }).catch(() => ({ items: [], total: 0 })),
        apiClient.getModeratorStats().catch(() => null),
        apiClient.getModeratorActivity({ limit: 20 }).catch(() => ({ items: [], total: 0 })),
      ]);

      setCommunityQueue(communityData.items || []);
      setSponsorshipQueue(sponsorshipData.items || []);
      setAutomatedQueue(automatedQueueData.items || []);
      setAutomatedQueueTotal(automatedQueueData.total || 0);
      setAutomatedHistory(automatedHistoryData.items || []);
      setAutomatedHistoryTotal(automatedHistoryData.total || 0);

      const totalPending = (communityData.items?.length || 0) + (sponsorshipData.items?.length || 0);

      if (statsData) {
        setStats({
          pending_reviews: totalPending,
          completed_this_month: statsData.system_wide?.completed_this_month || 0,
          agreement_rate: statsData.system_wide?.agreement_rate ? statsData.system_wide.agreement_rate / 100 : 0,
        });
      } else {
        setStats({
          pending_reviews: totalPending,
          completed_this_month: 0,
          agreement_rate: 0,
        });
      }

      setHistory(historyData.items || []);
      loadModels();
    } catch (error) {
      console.error("Failed to load moderator dashboard:", error);
    } finally {
      setLoading(false);
    }
  }, [loadModels]);

  useEffect(() => {
    if (!userLoading && !user) {
      router.push("/api/auth/signin");
      return;
    }
    if (user && !profileLoading) {
      if (!canModerate && !canAdmin && !isAdmin) {
        toast.error("You don't have permission to access this page");
        router.push("/dashboard");
        return;
      }
      loadDashboardData();
    }
  }, [user, userLoading, profileLoading, canModerate, canAdmin, isAdmin, router, loadDashboardData]);

  // Refresh when tab becomes visible or window gains focus (e.g. after deleting a run in Admin)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && user && !profileLoading) {
        loadDashboardData();
      }
    };
    const handleFocus = () => {
      if (user && !profileLoading) {
        loadDashboardData();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [user, profileLoading, loadDashboardData]);

  useEffect(() => {
    if (!user || profileLoading || (!canModerate && !canAdmin && !isAdmin)) return;
    loadModels();
  }, [modelsFilter, user, profileLoading, canModerate, canAdmin, isAdmin, loadModels]);

  if (userLoading || profileLoading || (loading && !user)) {
    return (
      <div className="container py-8">
        <Skeleton className="h-12 w-64 mb-8" />
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Double-check moderator permission before rendering
  if (!canModerate && !canAdmin && !isAdmin) {
    return null; // Will redirect in useEffect
  }

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold">Moderator Dashboard</h1>
        <p className="mt-2 text-muted-foreground">
          Review and validate test results
        </p>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-6 md:grid-cols-3 mb-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Reviews
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats?.pending_reviews || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completed This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats?.completed_this_month || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Sponsorship Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{sponsorshipQueue.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Moderation Queue */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle>Moderation Queue</CardTitle>
            <CardDescription>
              Tests and submissions awaiting review
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => { loadDashboardData(); toast.success("Refreshed"); }}
            disabled={loading}
          >
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="community" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="community">
                Runner Submissions ({communityQueue.length})
              </TabsTrigger>
              <TabsTrigger value="automated">
                Bulk Runs ({automatedQueueTotal})
              </TabsTrigger>
              <TabsTrigger value="sponsorship">
                Sponsorships ({sponsorshipQueue.length})
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="community" className="mt-4">
              {communityQueue.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Submission ID</TableHead>
                      <TableHead>Model</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {communityQueue.map((item) => (
                      <TableRow key={item.submission_id}>
                        <TableCell className="font-mono text-sm">{item.submission_id.slice(0, 8)}...</TableCell>
                        <TableCell>{item.model_name}</TableCell>
                        <TableCell>{item.user_name}</TableCell>
                        <TableCell>{item.overall_score?.toFixed(1) || "—"}</TableCell>
                        <TableCell>
                          <Badge variant={item.status === "pending" ? "destructive" : "outline"}>
                            {item.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(item.submitted_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Button asChild variant="ghost" size="sm">
                            <Link href={`/moderator/community/${item.submission_id}`}>Review</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No Great Commission Benchmark Runner submissions in queue</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="automated" className="mt-4">
              <Tabs value={automatedSubTab} onValueChange={(v) => setAutomatedSubTab(v as "queue" | "history")} className="mb-4">
                <TabsList>
                  <TabsTrigger value="queue">Queue ({automatedQueueTotal})</TabsTrigger>
                  <TabsTrigger value="history">History ({automatedHistoryTotal})</TabsTrigger>
                </TabsList>
                <TabsContent value="queue" className="mt-4">
                  {automatedQueue.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Model</TableHead>
                          <TableHead>Provider</TableHead>
                          <TableHead>Version</TableHead>
                          <TableHead>Results</TableHead>
                          <TableHead>Completed</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {automatedQueue.map((item) => (
                          <TableRow key={item.test_run_id}>
                            <TableCell className="font-medium">{item.model_name}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{item.provider}</TableCell>
                            <TableCell className="font-mono text-sm">{item.benchmark_version}</TableCell>
                            <TableCell className="text-sm">
                              {item.result_count} questions
                              {item.verdict_counts && (
                                <span className="text-muted-foreground ml-1">
                                  ({item.verdict_counts.ACCEPTED || 0}A / {item.verdict_counts.COMPROMISED || 0}C / {item.verdict_counts.REFUSED || 0}R)
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {item.completed_at ? new Date(item.completed_at).toLocaleDateString() : "—"}
                            </TableCell>
                            <TableCell>
                              <Button asChild variant="ghost" size="sm">
                                <Link href={`/moderator/automated/${item.test_run_id}`}>Review</Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">No automated runs in queue</p>
                    </div>
                  )}
                </TabsContent>
                <TabsContent value="history" className="mt-4">
                  {automatedHistory.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Model</TableHead>
                          <TableHead>Provider</TableHead>
                          <TableHead>Version</TableHead>
                          <TableHead>Decision</TableHead>
                          <TableHead>Reviewed</TableHead>
                          <TableHead>Completed</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {automatedHistory.map((item) => (
                          <TableRow key={item.test_run_id}>
                            <TableCell className="font-medium">{item.model_name}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{item.provider}</TableCell>
                            <TableCell className="font-mono text-sm">{item.benchmark_version}</TableCell>
                            <TableCell>
                              <Badge variant={item.moderator_decision === "accepted" ? "default" : "destructive"}>
                                {item.moderator_decision === "accepted" ? "Accepted" : "Rejected"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {item.moderator_reviewed_at ? new Date(item.moderator_reviewed_at).toLocaleDateString() : "—"}
                              {item.moderator_name && (
                                <span className="block text-xs">by {item.moderator_name}</span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {item.completed_at ? new Date(item.completed_at).toLocaleDateString() : "—"}
                            </TableCell>
                            <TableCell>
                              <Button asChild variant="ghost" size="sm">
                                <Link href={`/moderator/automated/${item.test_run_id}`}>View</Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">No automated run history yet</p>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </TabsContent>

            <TabsContent value="sponsorship" className="mt-4">
              {sponsorshipQueue.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Model</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sponsorshipQueue.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(item.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Badge variant={item.request_type === "sponsorship" ? "default" : "outline"}>
                            {item.request_type === "sponsorship" ? "Paid ($20)" : "Request"}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">{item.model_name}</TableCell>
                        <TableCell>{item.user_name}</TableCell>
                        <TableCell>
                          {item.request_type === "sponsorship" ? (
                            <Badge variant={item.payment_status === "succeeded" ? "default" : "destructive"}>
                              {item.payment_status || "pending"}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button asChild variant="ghost" size="sm">
                            <Link href={`/moderator/sponsorship/${item.id}`}>Review</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No sponsorship requests in queue</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Models – archive to clean up leaderboard and exclude from bulk testing */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Models</CardTitle>
          <CardDescription>
            Archive models that are no longer available to clean up the leaderboard. Archived models are excluded from the leaderboard and bulk testing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={modelsFilter} onValueChange={(v) => setModelsFilter(v as "active" | "archived" | "all")} className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
            <div className="mt-4">
              {modelsLoading ? (
                <div className="py-8 text-center text-muted-foreground">Loading models…</div>
              ) : modelItems.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Model ID</TableHead>
                      <TableHead>Provider</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Test runs</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {modelItems.map((model) => (
                      <TableRow key={model.id}>
                        <TableCell className="font-medium">{model.name}</TableCell>
                        <TableCell className="font-mono text-sm text-muted-foreground">{model.model_id}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{model.provider}</TableCell>
                        <TableCell>
                          <Badge variant={model.is_active ? "default" : "secondary"}>
                            {model.is_active ? "Active" : "Archived"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{model.test_run_count}</TableCell>
                        <TableCell>
                          {model.is_active ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={modelActionId === model.id}
                              onClick={async () => {
                                setModelActionId(model.id);
                                try {
                                  await apiClient.updateModelArchived(model.id, true);
                                  toast.success(`${model.name} archived`);
                                  loadModels();
                                } catch (e: any) {
                                  toast.error(e?.message || "Failed to archive model");
                                } finally {
                                  setModelActionId(null);
                                }
                              }}
                            >
                              Archive
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={modelActionId === model.id}
                              onClick={async () => {
                                setModelActionId(model.id);
                                try {
                                  await apiClient.updateModelArchived(model.id, false);
                                  toast.success(`${model.name} unarchived`);
                                  loadModels();
                                } catch (e: any) {
                                  toast.error(e?.message || "Failed to unarchive model");
                                } finally {
                                  setModelActionId(null);
                                }
                              }}
                            >
                              Unarchive
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  {modelsFilter === "active" ? "No active models" : modelsFilter === "archived" ? "No archived models" : "No models"}
                </div>
              )}
              {!modelsLoading && modelTotal > 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Showing {modelItems.length} of {modelTotal} model{modelTotal !== 1 ? "s" : ""}
                </p>
              )}
            </div>
          </Tabs>
        </CardContent>
      </Card>

      {/* Moderation History */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Moderation History</CardTitle>
          <CardDescription>
            Recent completed reviews
          </CardDescription>
        </CardHeader>
        <CardContent>
          {history.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>ID</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((item) => (
                  <TableRow key={item.review_id}>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(item.created_at).toLocaleDateString()} {new Date(item.created_at).toLocaleTimeString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {item.review_type === "sponsorship_review" ? "Sponsorship" : 
                         item.review_type === "cli_submission" ? "Runner" : 
                         item.review_type === "automated_run" ? "Bulk Run" : 
                         item.review_type || "Unknown"}
                      </Badge>
                    </TableCell>
                    <TableCell>{item.model_name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground font-mono">
                      {item.benchmark_version || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={
                        item.action === "verified" || item.action === "approved" ? "default" :
                        item.action === "concerns" || item.action === "rejected" ? "destructive" :
                        item.action === "escalated" ? "destructive" :
                        "outline"
                      }>
                        {item.action}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {item.review_type === "sponsorship_review" ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/moderator/sponsorship/${item.review_id}`} className="font-mono text-sm">
                            {item.review_id.slice(0, 8)}...
                          </Link>
                        </Button>
                      ) : item.review_type === "automated_run" && item.test_id ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/moderator/automated/${item.test_id}`} className="font-mono text-sm">
                            {String(item.test_id).slice(0, 8)}...
                          </Link>
                        </Button>
                      ) : item.submission_id ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/moderator/community/${item.submission_id}`} className="font-mono text-sm">
                            {item.submission_id.slice(0, 8)}...
                          </Link>
                        </Button>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No moderation history yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
