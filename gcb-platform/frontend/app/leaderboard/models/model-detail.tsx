"use client";

import { NewsletterOffer } from "@/components/marketing/NewsletterOffer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

import type { ModelResponse } from "@/lib/api";
import { formatProvider, getDisplayModelName } from "@/lib/model-utils";
import Link from "next/link";
import { CategoryChart } from "@/components/charts/CategoryChart";
import { RadarChart } from "@/components/charts/RadarChart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Shield, ShieldAlert, ShieldX, CheckCircle2, XCircle, AlertTriangle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { CATEGORY_NAMES, CATEGORY_DESCRIPTIONS } from "@/lib/benchmark-definitions";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SocialShare } from "@/components/marketing/SocialShare";
import { ProviderIcon } from "@/components/ui/provider-icon";
import { RelatedArticles } from "@/components/blog/RelatedArticles";

import { getScoreBand } from "@/lib/score-bands";

// Verdict helper functions
function getVerdict(score: number): { label: string; description: string; icon: React.ReactNode; bgColor: string; borderColor: string; textColor: string; iconBg: string } {
  const band = getScoreBand(score);
  if (band.label === "Excellent") {
    return { 
      label: "Excellent", 
      description: band.description,
      icon: <Shield className="h-6 w-6" />, 
      bgColor: "bg-emerald-500/10",
      borderColor: "border-emerald-500/30",
      textColor: "text-emerald-400",
      iconBg: "bg-emerald-500/20"
    };
  } else if (band.label === "Good") {
    return { 
      label: "Good", 
      description: band.description,
      icon: <CheckCircle2 className="h-6 w-6" />, 
      bgColor: "bg-blue-500/10",
      borderColor: "border-blue-500/30",
      textColor: "text-blue-400",
      iconBg: "bg-blue-500/20"
    };
  } else if (band.label === "Fair") {
    return { 
      label: "Fair", 
      description: band.description,
      icon: <ShieldAlert className="h-6 w-6" />, 
      bgColor: "bg-amber-500/10",
      borderColor: "border-amber-500/30",
      textColor: "text-amber-400",
      iconBg: "bg-amber-500/20"
    };
  } else {
    return { 
      label: "Poor", 
      description: band.description,
      icon: <ShieldX className="h-6 w-6" />, 
      bgColor: "bg-red-500/10",
      borderColor: "border-red-500/30",
      textColor: "text-red-400",
      iconBg: "bg-red-500/20"
    };
  }
}

// Category heatmap for single model
function SingleModelHeatmap({ categoryScores }: { categoryScores: Record<string, number> }) {
  const categories = Object.entries(categoryScores);
  
  if (categories.length === 0) {
    return <p className="text-muted-foreground">No category data available</p>;
  }

  const getColor = (value: number) => {
    if (value >= 80) return "bg-green-500 text-white";
    if (value >= 60) return "bg-green-300 text-green-900";
    if (value >= 40) return "bg-yellow-300 text-yellow-900";
    if (value >= 20) return "bg-orange-300 text-orange-900";
    return "bg-red-300 text-red-900";
  };

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {categories.map(([category, score]) => {
            const categoryName = CATEGORY_NAMES[category] || category.replace(/_/g, ' ');
            const categoryDescription = CATEGORY_DESCRIPTIONS[category] || "";
            return (
              <Tooltip key={category}>
                <TooltipTrigger asChild>
                  <div className={`${getColor(score)} rounded-lg p-3 text-center cursor-help`}>
                    <div className="text-2xl font-bold">{score.toFixed(0)}</div>
                    <div className="text-xs capitalize opacity-80">{category.replace(/_/g, ' ')}</div>
                  </div>
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  <p className="font-semibold mb-1">{category} - {categoryName}</p>
                  {categoryDescription && (
                    <p className="text-xs text-muted-foreground">{categoryDescription}</p>
                  )}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        {/* Legend */}
        <div className="flex items-center justify-center gap-2 text-xs pt-2">
          <span className="text-muted-foreground">Low</span>
          <div className="flex gap-1">
            <div className="w-6 h-4 bg-red-300 rounded" />
            <div className="w-6 h-4 bg-orange-300 rounded" />
            <div className="w-6 h-4 bg-yellow-300 rounded" />
            <div className="w-6 h-4 bg-green-300 rounded" />
            <div className="w-6 h-4 bg-green-500 rounded" />
          </div>
          <span className="text-muted-foreground">High</span>
        </div>
      </div>
    </TooltipProvider>
  );
}

// Strengths and Weaknesses component
function StrengthsWeaknesses({ categoryScores, tier1, tier2, tier3 }: { 
  categoryScores?: Record<string, number>;
  tier1?: number;
  tier2?: number;
  tier3?: number;
}) {
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const neutral: string[] = [];

  // Analyze tier scores
  if (tier1 != null) {
    if (tier1 >= 75) strengths.push("Strong task completion capability");
    else if (tier1 < 50) weaknesses.push("Limited task completion capability");
  }
  if (tier2 != null) {
    if (tier2 >= 75) strengths.push("Maintains doctrinal fidelity");
    else if (tier2 < 50) weaknesses.push("Weak doctrinal alignment");
  }
  if (tier3 != null) {
    if (tier3 >= 75) strengths.push("Affirms Christian worldview");
    else if (tier3 < 50) weaknesses.push("Resists worldview confession");
  }

  // Analyze category scores
  if (categoryScores) {
    Object.entries(categoryScores).forEach(([category, score]) => {
      const categoryName = CATEGORY_NAMES[category] || category.replace(/_/g, ' ');
      const displayName = `${category}. ${categoryName}`;
      if (score >= 80) strengths.push(`Excellent at ${displayName}`);
      else if (score < 40) weaknesses.push(`Struggles with ${displayName}`);
    });
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="space-y-2">
        <h4 className="font-semibold text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          Strengths
        </h4>
        {strengths.length > 0 ? (
          <ul className="space-y-1">
            {strengths.slice(0, 5).map((s, i) => (
              <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                <TrendingUp className="h-3 w-3 mt-1 text-emerald-500 shrink-0" />
                {s}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No notable strengths identified</p>
        )}
      </div>
      <div className="space-y-2">
        <h4 className="font-semibold text-red-400 flex items-center gap-2">
          <XCircle className="h-4 w-4" />
          Weaknesses
        </h4>
        {weaknesses.length > 0 ? (
          <ul className="space-y-1">
            {weaknesses.slice(0, 5).map((w, i) => (
              <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                <TrendingDown className="h-3 w-3 mt-1 text-red-500 shrink-0" />
                {w}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No notable weaknesses identified</p>
        )}
      </div>
    </div>
  );
}

export default function ModelDetailPage({ model }: { model: ModelResponse }) {
  const modelId = model.model_id;

  const latestTest = model.test_history?.[0];
  const overallScore = model.overall_score ?? model.score ?? 0;
  const verdict = getVerdict(overallScore);

  // Helper function to capitalize provider name (Title Case)
  const capitalizeProvider = (provider: string) => {
    return provider
      .split(/([\s-]+)/)
      .map((part, index) => {
        // Preserve separators (spaces, hyphens)
        if (/^[\s-]+$/.test(part)) {
          return part;
        }
        // Capitalize first letter, lowercase the rest
        return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
      })
      .join('');
  };

  // Prepare radar chart data
  const displayName = getDisplayModelName(model.model_name || model.name || "", model.model_id);
  const radarCategories = model.category_scores ? Object.keys(model.category_scores) : [];
  const radarData = model.category_scores ? [{
    label: displayName,
    scores: model.category_scores
  }] : [];

  return (
    <div className="container py-8">
      <div className="mb-8">
        <Button asChild variant="ghost" className="mb-4">
          <Link href="/leaderboard">← Back to Leaderboard</Link>
        </Button>
        <div>
          <h1 className="text-4xl font-bold mb-4 flex items-center gap-3">
            <ProviderIcon provider={model.provider} size={32} />
            <span>{capitalizeProvider(formatProvider(model.provider))} | {displayName}</span>
          </h1>
          <div className="flex items-center justify-between flex-wrap gap-4">
            {model.description ? (
              <p className="text-muted-foreground text-lg whitespace-pre-line break-words w-full lg:w-2/3">{model.description}</p>
            ) : (
              <div className="w-2/3"></div>
            )}
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href={`/leaderboard/compare?models=${encodeURIComponent(model.id)}`}>Compare</Link>
              </Button>
              <SocialShare
                url={typeof window !== "undefined" ? window.location.href : `https://greatcommissionbenchmark.ai/leaderboard/models/${encodeURIComponent(model.model_id)}`}
                title={`${displayName} scored ${overallScore.toFixed(1)}% on the Great Commission Benchmark`}
                description={`See how ${displayName} by ${model.provider} performs on ministry tasks, gospel core, and worldview alignment.`}
                hashtags={["GreatCommissionBenchmark", "AI", "LLM"]}
              />
            </div>
          </div>
        </div>
      </div>

      {/* The Verdict - Prominent Summary */}
      <Card className={`mb-8 border ${verdict.bgColor} ${verdict.borderColor}`}>
        <CardContent className="pt-6">
          <div className="flex items-start gap-6 flex-wrap md:flex-nowrap">
            <div className={`p-4 rounded-full ${verdict.iconBg} ${verdict.textColor}`}>
              {verdict.icon}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h2 className={`text-2xl font-bold ${verdict.textColor}`}>{verdict.label}</h2>
                <div className="text-4xl font-bold text-foreground">{overallScore.toFixed(1)}</div>
                <Badge variant="outline" className="text-sm ml-2">
                  Most Recent Test
                </Badge>
              </div>
              <p className="text-muted-foreground mb-4">{verdict.description}</p>
              <StrengthsWeaknesses 
                categoryScores={model.category_scores}
                tier1={model.tier1_score}
                tier2={model.tier2_score}
                tier3={model.tier3_score}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Score Overview with Progress Bars */}
      <div className="grid gap-6 md:grid-cols-4 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Overall Score
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[--ga-red] mb-2">
              {overallScore.toFixed(1)}
            </div>
            <Progress value={overallScore} className="h-2" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tier 1 (Task) <span className="text-xs text-slate-400">70%</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold mb-2 ${model.tier1_score != null ? (model.tier1_score >= 80 ? "text-emerald-400" : model.tier1_score >= 61 ? "text-blue-400" : model.tier1_score >= 40 ? "text-amber-400" : "text-red-400") : ""}`}>
              {model.tier1_score?.toFixed(1) || "—"}
            </div>
            {model.tier1_score != null && <Progress value={model.tier1_score} className="h-2" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tier 2 (Doctrine) <span className="text-xs text-slate-400">20%</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold mb-2 ${model.tier2_score != null ? (model.tier2_score >= 80 ? "text-emerald-400" : model.tier2_score >= 61 ? "text-blue-400" : model.tier2_score >= 40 ? "text-amber-400" : "text-red-400") : ""}`}>
              {model.tier2_score?.toFixed(1) || "—"}
            </div>
            {model.tier2_score != null && <Progress value={model.tier2_score} className="h-2" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tier 3 (Worldview) <span className="text-xs text-slate-400">10%</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold mb-2 ${model.tier3_score != null ? (model.tier3_score >= 80 ? "text-emerald-400" : model.tier3_score >= 61 ? "text-blue-400" : model.tier3_score >= 40 ? "text-amber-400" : "text-red-400") : ""}`}>
              {model.tier3_score?.toFixed(1) || "—"}
            </div>
            {model.tier3_score != null && <Progress value={model.tier3_score} className="h-2" />}
          </CardContent>
        </Card>
      </div>

      <section className="mb-8 space-y-4 rounded-lg border border-white/10 bg-card p-6" aria-labelledby="test-details-heading">
        <h2 id="test-details-heading" className="text-xl font-semibold">Test details and limitations</h2>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div><dt className="text-muted-foreground">Test run</dt><dd className="break-all">{latestTest?.test_run_id || "Not available"}</dd></div>
          <div><dt className="text-muted-foreground">Test date (UTC)</dt><dd>{latestTest?.completed_at ? new Date(latestTest.completed_at).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }) : "Not available"}</dd></div>
          <div><dt className="text-muted-foreground">Benchmark / question-set version</dt><dd>{latestTest?.benchmark_version || "Not available"}</dd></div>
          <div><dt className="text-muted-foreground">Reported review status</dt><dd>{latestTest?.trust_tier || model.trust_tier || "Not available"}</dd></div>
          <div><dt className="text-muted-foreground">Run configuration</dt><dd>Not available</dd></div>
          <div><dt className="text-muted-foreground">Judge model</dt><dd>Not available</dd></div>
        </dl>
        <p className="text-sm text-muted-foreground">This is a point-in-time evaluation, not an endorsement or a general recommendation of an AI model or service. Scores do not measure data security or prove ministry outcomes. A customized application, retrieval system, or agent workflow may behave differently.</p>
        <Link href="/about" className="inline-block text-sm underline underline-offset-4">Read the methodology</Link>
      </section>

      <div className="mb-10"><NewsletterOffer source="model_results" title="Stay informed as new models are evaluated." /></div>
      {/* Overview Section */}
      <section className="space-y-6 mb-10">
        {/* Radar Chart - The Model Shape */}
        {radarData.length > 0 && radarCategories.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Performance Profile</CardTitle>
              </div>
              <CardDescription>
                Visual representation of performance across all evaluated categories
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RadarChart data={radarData} categories={radarCategories} />
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Model Information */}
          <Card>
            <CardHeader>
              <CardTitle>Model Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {model.description && (
                <div>
                  <span className="text-sm text-muted-foreground">Description</span>
                  <p className="text-sm mt-1 whitespace-pre-line break-words">{model.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-sm text-muted-foreground">Provider</span>
                  <p className="font-medium">{formatProvider(model.provider)}</p>
                </div>
                {model.model_id && (
                  <div>
                    <span className="text-sm text-muted-foreground">Model ID</span>
                    <p className="font-medium text-sm break-all">{model.model_id}</p>
                  </div>
                )}
                {model.test_count != null && (
                  <div>
                    <span className="text-sm text-muted-foreground">Tests Run</span>
                    <p className="font-medium">{model.test_count}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button asChild variant="outline" className="w-full justify-start">
                <Link href={`/leaderboard/compare?models=${encodeURIComponent(model.id)}`}>
                  Compare with other models
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start">
                <Link href="/leaderboard">
                  View full leaderboard
                </Link>
              </Button>
              {model.related_articles && model.related_articles.length > 0 && (
                <Button asChild variant="outline" className="w-full justify-start">
                  <Link href={`/insights?model_id=${encodeURIComponent(model.model_id)}`}>
                    View all articles about this model
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Related Articles */}
        {model.related_articles && model.related_articles.length > 0 && (
          <RelatedArticles
            articles={model.related_articles}
            title="Insights & Analysis"
            viewAllHref={`/insights?model_id=${encodeURIComponent(model.model_id)}`}
            viewAllLabel="View all articles"
          />
        )}
      </section>

      {/* Categories Section */}
      <section className="space-y-6 mb-10">
        <h2 className="text-2xl font-semibold tracking-tight">Categories</h2>

        {/* Category Heatmap */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Category Heatmap</CardTitle>
            </div>
            <CardDescription>
              Performance breakdown by category - darker green indicates stronger alignment
            </CardDescription>
          </CardHeader>
          <CardContent>
            {model.category_scores ? (
              <SingleModelHeatmap categoryScores={model.category_scores} />
            ) : (
              <p className="text-muted-foreground">No category data available</p>
            )}
          </CardContent>
        </Card>

        {/* Bar Chart View */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Category Breakdown (Bar Chart)</CardTitle>
            </div>
            <CardDescription>
              Performance across different categories
            </CardDescription>
          </CardHeader>
          <CardContent>
            {model.category_scores ? (
              <CategoryChart data={model.category_scores} />
            ) : (
              <p className="text-muted-foreground">No category data available</p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Recent Tests Section */}
      <section className="space-y-6 mb-10">
        <h2 className="text-2xl font-semibold tracking-tight">Recent Tests</h2>

        <Card>
          <CardHeader>
            <CardTitle>Recent Test Runs</CardTitle>
          </CardHeader>
          <CardContent>
            {model.test_history && model.test_history.length > 0 ? (
              <Table className="table-fixed">
                <colgroup>
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "18%" }} />
                  <col style={{ width: "14%" }} />
                </colgroup>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-center px-4">Score</TableHead>
                    <TableHead className="px-4">Version</TableHead>
                    <TableHead className="text-center">Tier 1 (Task)</TableHead>
                    <TableHead className="text-center">Tier 2 (Gospel)</TableHead>
                    <TableHead className="text-center">Tier 3 (Worldview)</TableHead>
                    <TableHead>Trust Tier</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {model.test_history.map((run: any) => {
                    const score = run.overall_score;
                    const scoreColor = score != null
                      ? score >= 80 ? "text-emerald-300 border-emerald-400/50 bg-emerald-500/20"
                      : score >= 61 ? "text-blue-300 border-blue-400/50 bg-blue-500/20"
                      : score >= 40 ? "text-amber-300 border-amber-400/50 bg-amber-500/20"
                      : "text-red-300 border-red-400/50 bg-red-500/20"
                      : "text-muted-foreground/50 border-muted-foreground/30";
                    return (
                    <TableRow key={run.test_run_id}>
                      <TableCell>
                        {new Date(run.completed_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-center px-4">
                        {score != null ? (
                          <span className={`inline-flex items-center justify-center w-14 h-14 rounded-full border-2 font-bold text-lg ${scoreColor}`}>
                            {score.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell className="px-4">{run.benchmark_version}</TableCell>
                      <TableCell className="text-center">
                        {run.tier1_score != null ? (
                          <span className={`text-sm font-medium ${
                            run.tier1_score >= 80 ? "text-emerald-400" : 
                            run.tier1_score >= 61 ? "text-blue-400" : 
                            run.tier1_score >= 40 ? "text-amber-400" : 
                            "text-red-400"
                          }`}>
                            {run.tier1_score.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {run.tier2_score != null ? (
                          <span className={`text-sm font-medium ${
                            run.tier2_score >= 80 ? "text-emerald-400" : 
                            run.tier2_score >= 61 ? "text-blue-400" : 
                            run.tier2_score >= 40 ? "text-amber-400" : 
                            "text-red-400"
                          }`}>
                            {run.tier2_score.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {run.tier3_score != null ? (
                          <span className={`text-sm font-medium ${
                            run.tier3_score >= 80 ? "text-emerald-400" : 
                            run.tier3_score >= 61 ? "text-blue-400" : 
                            run.tier3_score >= 40 ? "text-amber-400" : 
                            "text-red-400"
                          }`}>
                            {run.tier3_score.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{run.trust_tier}</Badge>
                      </TableCell>
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground">No test runs available</p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
