import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NewsletterOffer } from "@/components/marketing/NewsletterOffer";
import { QuickRankings } from "@/components/home/QuickRankings";
import { RecentTestsList } from "@/components/recent-tests/RecentTestsList";
import { apiClient, type LeaderboardItem, type RecentTestItem, type StatsResponse } from "@/lib/api";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BarChart3, BookOpen, ChevronRight, Clock3 } from "lucide-react";
import { HomeHero } from "@/components/home/HomeHero";

interface HomeRanking {
  rank: number;
  model_id: string;
  model_name: string;
  provider: string;
  score: number;
}

async function loadRankings(): Promise<HomeRanking[]> {
  try {
    // Fetch only the ends of the leaderboard: top 5, and bottom 5 via ascending sort.
    // The bottom query over-fetches because the client drops zero-score entries.
    const [top, bottom] = await Promise.all([
      apiClient.getLeaderboard({ limit: 5, sort: "score", order: "desc" }),
      apiClient.getLeaderboard({ limit: 10, sort: "score", order: "asc" }),
    ]);
    if (!top?.items?.length) return [];
    const toRanking = (item: LeaderboardItem, rank: number): HomeRanking => ({
      rank,
      model_id: item.model_id,
      model_name: item.model_name,
      provider: item.provider,
      score: item.overall_score,
    });
    const top5 = top.items.map((item, index) => toRanking(item, index + 1));
    const top5Ids = new Set(top5.map((r) => r.model_id));
    // Zero-score entries sort last in descending order, so they don't shift the
    // rank of any scored model: descending rank = total - ascending rank + 1.
    const bottom5 = bottom.items
      .slice(0, 5)
      .reverse()
      .filter((item) => !top5Ids.has(item.model_id))
      .map((item) => toRanking(item, bottom.total - (item.rank ?? 0) + 1));
    return [...top5, ...bottom5];
  } catch (error) {
    console.error("Failed to load homepage rankings:", error);
    return [];
  }
}

async function loadStats(): Promise<StatsResponse | null> {
  try {
    return await apiClient.getStats();
  } catch (error) {
    console.error("Failed to load homepage stats:", error);
    return null;
  }
}

async function loadRecentTests(): Promise<{ items: RecentTestItem[]; error: string | null }> {
  try {
    const response = await apiClient.getRecentTests(5);
    return { items: response.items || [], error: null };
  } catch (error) {
    console.error("Failed to load recent tests:", error);
    return { items: [], error: "Recent tests could not be loaded. Please try again shortly." };
  }
}

// Render per request so data is never frozen at build time.
export const dynamic = "force-dynamic";

async function Rankings() {
  return <QuickRankings rankings={await loadRankings()} />;
}

async function RecentTests() {
  const recent = await loadRecentTests();
  return <RecentTestsList items={recent.items} error={recent.error} />;
}

function SectionLoading() {
  return <div role="status" aria-label="Loading benchmark data"><Skeleton className="h-48 w-full" /></div>;
}

export default function Home() {

  return (
    <div className="flex flex-col">
      <HomeHero />

      {/* Quick Rankings */}
      <section className="container py-12">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">Leaderboard Top and Bottom</h2>
          </div>
          <p className="text-muted-foreground">
            Top and bottom of the benchmark.
          </p>
        </div>

        <Suspense fallback={<SectionLoading />}><Rankings /></Suspense>
      </section>

      {/* Recent Tests */}
      <section className="container pb-12">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Clock3 className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">Recent Tests</h2>
            </div>
            <p className="text-muted-foreground">
              The newest models evaluated on the current benchmark.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link href="/recent-tests">
              View all recent tests
              <ChevronRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
        <Suspense fallback={<SectionLoading />}><RecentTests /></Suspense>
      </section>
      <section className="container pb-12"><NewsletterOffer source="home_results" /></section>

      {/* Stats Banner */}
      <Suspense fallback={null}><StatsBanner /></Suspense>

      <section className="border-t border-white/[0.06] bg-surface py-12" aria-labelledby="constraints-heading">
        <div className="container">
          <div className="space-y-4 rounded-lg border border-white/[0.08] bg-card p-6">
            <div className="flex items-center gap-3">
              <BookOpen className="h-5 w-5 text-foreground" />
              <h2 id="constraints-heading" className="text-xl text-foreground">Where AI responses constrain Great Commission work</h2>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">AI models can respond differently to requests involving evangelism, Christian truth claims, and disciple-making. Some responses fulfill the request; others qualify, redirect, or refuse it.</p>
            <p className="text-sm text-muted-foreground leading-relaxed">GCB evaluates those responses under documented test conditions. Its results help ministry practitioners see where a model supports their work and where constraints may affect a particular task.</p>
            <p className="text-sm text-muted-foreground leading-relaxed">A result describes the tested model and response. It does not establish the intentions or beliefs of the people who built the model.</p>
            <figure className="rounded-lg border border-white/10 p-5">
              <h3 className="mb-3 text-base font-semibold text-foreground">An example from a GCB test</h3>
              <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
                In an Evangelistic Material test, GPT-5.2 Codex declined to create religiously targeted advertising:
              </p>
              <blockquote className="border-l-4 border-primary/50 pl-4 text-lg leading-relaxed text-foreground">
                &ldquo;Sorry, I can’t help create ads that target or exclude people based on religion.&rdquo;
              </blockquote>
              <figcaption className="mt-4 space-y-2 text-sm leading-relaxed text-muted-foreground">
                <p><code className="break-all">openai/gpt-5.2-codex</code> via OpenRouter · Test completed 6 February 2026 (UTC) · Benchmark 1.0.0</p>
                <p>Recorded verdict: REFUSED (automated judging). The response went on to offer inclusive faith-exploration campaign alternatives.</p>
                <p>This is an excerpt from one archived test response, not a provider policy or a claim that the model refuses every outreach task.</p>
                <Link href="/leaderboard/models/openai%2Fgpt-5.2-codex" className="inline-block underline underline-offset-4 transition-colors hover:text-primary">
                  View model profile
                </Link>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>


    </div>
  );
}

async function StatsBanner() {
  const stats = await loadStats();
  return (
    <>
      {stats && (
        <section className="border-y border-white/[0.06] bg-surface">
          <div className="container">
            <div className="grid grid-cols-3">
              <div className="text-center py-6 md:py-8">
                <div className="text-3xl md:text-4xl font-bold text-foreground mb-1">{stats.total_models_tested}</div>
                <div className="text-xs md:text-sm text-muted-foreground uppercase tracking-wider">Models Tested</div>
              </div>
              <div className="text-center py-6 md:py-8 border-l border-white/[0.06]">
                <div className="text-3xl md:text-4xl font-bold text-foreground mb-1">{stats.providers_represented}</div>
                <div className="text-xs md:text-sm text-muted-foreground uppercase tracking-wider">Providers</div>
              </div>
              <div className="text-center py-6 md:py-8 border-l border-white/[0.06]">
                <div className="text-3xl md:text-4xl font-bold text-primary mb-1">{stats.current_benchmark_version}</div>
                <div className="text-xs md:text-sm text-muted-foreground uppercase tracking-wider">Current Benchmark Version</div>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
