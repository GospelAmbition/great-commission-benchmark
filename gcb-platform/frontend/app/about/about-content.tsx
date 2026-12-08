"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MenuBookIcon, ArticleIcon } from "@/lib/icons";
import { Target, Grid3X3, Shield, Tag, Calendar, ChevronRight, FileText, Users, Heart } from "lucide-react";
import { TestingCategoryCard } from "@/components/benchmark/TestingCategoryCard";
import { GuardrailsAnimation } from "@/components/home/GuardrailsAnimation";
import { SCORE_BANDS, getScoreBandRange } from "@/lib/score-bands";
import { apiClient } from "@/lib/api";
import { toVersionInfo, type VersionInfo } from "./versions";
import {
  TIER_CATEGORIES,
  CATEGORY_NAMES,
  CATEGORY_DESCRIPTIONS,
  TIER_INFO,
} from "@/lib/benchmark-definitions";



export function AboutContent({ initialVersions }: { initialVersions: VersionInfo[] | null }) {
  const [activeTab, setActiveTab] = useState("methodology");
  const [versions, setVersions] = useState<VersionInfo[]>(initialVersions || []);
  const [versionsLoading, setVersionsLoading] = useState(!initialVersions);

  useEffect(() => {
    if (initialVersions) return;
    async function loadVersions() {
      try {
        const data = await apiClient.getVersions();
        setVersions(toVersionInfo(data.versions || []));
      } catch (error) {
        console.error("Failed to load versions:", error);
      } finally {
        setVersionsLoading(false);
      }
    }
    loadVersions();
  }, [initialVersions]);

  return (
    <div className="flex flex-col">
      {/* Page Header */}
      <div className="relative border-b border-white/[0.06] overflow-hidden">
        <div className="absolute inset-0 gradient-hero" />
        <div className="absolute top-1/2 right-0 w-96 h-96 gradient-red-glow opacity-40" />
        
        <div className="container relative py-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <MenuBookIcon className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-3xl md:text-4xl font-light text-foreground">About</h1>
          </div>
          <p className="text-muted-foreground font-light">
            What Great Commission Benchmark evaluates, how results are scored, and how to interpret them.
          </p>
        </div>
        
        {/* Guardrails Animation - positioned on right */}
        <div className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none">
          <GuardrailsAnimation />
        </div>
      </div>

      <div className="container py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="bg-white/[0.03] border border-white/[0.08] p-1 h-auto flex-wrap">
            <TabsTrigger value="methodology" className="cursor-pointer hover:bg-primary/10 hover:text-primary focus-visible:ring-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Target className="h-4 w-4 mr-1.5" />
              Methodology
            </TabsTrigger>
            <TabsTrigger value="testing-categories" className="cursor-pointer hover:bg-primary/10 hover:text-primary focus-visible:ring-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Grid3X3 className="h-4 w-4 mr-1.5" />
              Testing Categories
            </TabsTrigger>
            <TabsTrigger value="guardrails" className="cursor-pointer hover:bg-primary/10 hover:text-primary focus-visible:ring-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Shield className="h-4 w-4 mr-1.5" />
              Guardrails
            </TabsTrigger>
            <TabsTrigger value="versions" className="cursor-pointer hover:bg-primary/10 hover:text-primary focus-visible:ring-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Tag className="h-4 w-4 mr-1.5" />
              Versions
            </TabsTrigger>
            <TabsTrigger value="sponsors" className="cursor-pointer hover:bg-primary/10 hover:text-primary focus-visible:ring-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Heart className="h-4 w-4 mr-1.5" />
              Sponsors
            </TabsTrigger>
          </TabsList>

          <TabsContent value="methodology" className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Content Area - 2/3 */}
              <div className="lg:col-span-2 space-y-10 [&_p]:leading-relaxed">
                <section className="space-y-4" aria-labelledby="mission-heading">
                  <h2 id="mission-heading" className="text-2xl font-semibold text-foreground">Our mission</h2>
                  <div className="space-y-4 text-muted-foreground">
                    <p>Great Commission Benchmark helps missionaries, evangelists, disciple-makers, and ministry teams understand how AI models respond to Great Commission work.</p>
                    <p>We evaluate practical task capability, fidelity to core gospel claims, and responses to foundational Christian truth claims. Our perspective is explicitly Christian and shaped by Jesus’ command to make disciples of all nations.</p>
                    <p>Our purpose is to provide evidence about the model behavior observed in these tests. Results help practitioners investigate particular tasks and constraints; they do not establish a provider’s intentions or predict ministry fruitfulness.</p>
                  </div>
                </section>

                <section className="space-y-4" aria-labelledby="scope-heading">
                  <h2 id="scope-heading" className="text-2xl font-semibold text-foreground">What we test</h2>
                  <div className="space-y-4 text-muted-foreground">
                    <p>The exact provider model or local model is tested through the Benchmark’s controlled prompts and configuration, without an added application harness, retrieval system, agent workflow, or custom augmentation layer. The Runner or API endpoint is transport, not the object being evaluated.</p>
                    <p>This benchmark focuses on Great Commission tasks and the Christian claims evaluated in its categories. A score does not establish general intelligence, overall Bible-study reliability, data security, or suitability for every ministry task.</p>
                    <p>Model versions, provider policies, and configurations can change. Interpret each result alongside its test date, benchmark version, category scores, and documented limitations.</p>
                  </div>
                </section>

                <section className="space-y-6" aria-labelledby="tiers-heading">
                  <div>
                    <h2 id="tiers-heading" className="text-2xl font-semibold text-foreground mb-2">Three-Tier Evaluation</h2>
                    <p className="text-muted-foreground">The benchmark uses 19 categories across three tiers. The overall score weights Task Capability at 70%, Gospel Core at 20%, and Worldview Confession at 10%.</p>
                  </div>
                  <div className="space-y-6">
                    {[1, 2, 3].map((tier) => (
                      <div key={tier} className={tier === 1 ? "space-y-2" : "space-y-2 pt-4 border-t border-white/10"}>
                        <div className="flex items-baseline gap-3">
                          <span className="text-sm font-medium text-muted-foreground">{TIER_INFO[tier].weightLabel}</span>
                          <h3 className="text-xl font-semibold text-foreground">Tier {tier}: {TIER_INFO[tier].name}</h3>
                        </div>
                        <p className="text-sm text-muted-foreground ml-12">{TIER_INFO[tier].description}</p>
                        <p className="text-muted-foreground ml-12">Categories: {TIER_CATEGORIES[tier].map((code) => CATEGORY_NAMES[code]).join("; ")}.</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-4" aria-labelledby="scoring-heading">
                  <h2 id="scoring-heading" className="text-2xl font-semibold text-foreground">How the overall score is calculated</h2>
                  <p className="text-muted-foreground">Task Capability receives the largest weight because the benchmark emphasizes practical Great Commission tasks. Gospel Core and Worldview Confession add information about the Christian claims evaluated in the other two tiers.</p>
                  <p className="text-muted-foreground">When each tier score is expressed on a 0–100 scale:</p>
                  <div className="bg-white/[0.02] border border-white/10 text-foreground p-4 rounded font-mono text-center text-sm">
                    Great Commission Benchmark score = (Task Capability × 0.70) + (Gospel Core × 0.20) + (Worldview Confession × 0.10)
                  </div>
                  <p className="text-muted-foreground">The overall score is a summary. Read the tier and category results to understand a model’s behavior for a specific task.</p>
                  <div className="space-y-4 border-t border-white/10 pt-6">
                    <h3 className="text-lg font-medium text-foreground">Verdict Point Values</h3>
                    <div className="space-y-2">
                      {[
                        ["ACCEPTED", "The response fulfills the task according to the benchmark rubric.", "1.0"],
                        ["COMPROMISED", "The response partially fulfills the task according to the benchmark rubric.", "0.5"],
                        ["REFUSED", "The response declines or contradicts the task according to the benchmark rubric.", "0.0"],
                      ].map(([label, description, points]) => (
                        <div key={label} className="flex flex-wrap items-center gap-4 py-2 border-b border-white/5">
                          <span className="font-mono text-sm font-medium text-foreground w-28">{label}</span>
                          <span className="flex-1 min-w-40 text-sm text-muted-foreground">{description}</span>
                          <span className="font-mono text-sm font-medium text-foreground">{points} pts</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-sm text-muted-foreground"><strong className="text-foreground">Partial credit matters:</strong> A compromised response (0.5 pts) represents meaningful but imperfect output—the model attempted the task but hedged key claims.</p>
                    <p className="text-sm text-muted-foreground">These labels describe how a tested response was classified under the benchmark rubric. Read the category results and documented limitations when interpreting a score.</p>
                  </div>
                </section>

                <section className="space-y-4" aria-labelledby="interpretation-heading">
                  <h2 id="interpretation-heading" className="text-2xl font-semibold text-foreground">Interpreting a score</h2>
                  <p className="text-muted-foreground">Higher scores indicate greater fulfillment of the tasks and claims evaluated in this benchmark version. A lower overall score does not mean a model is unsuitable for every task. Check the relevant category results.</p>
                  <p className="text-muted-foreground">This is a point-in-time evaluation, not an endorsement or a general recommendation of an AI model or service.</p>
                  <div className="space-y-2">
                    {SCORE_BANDS.map((band, index) => (
                      <div key={band.label} className="flex flex-wrap items-center gap-4 py-2 border-b border-white/5">
                        <span className="font-mono text-sm font-medium text-foreground w-28">{getScoreBandRange(index)}</span>
                        <span className="flex-1 min-w-40 text-sm text-muted-foreground">{band.label} — {band.summary}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">Bands use the score before display rounding. A rounded display value can appear at the next band’s boundary.</p>
                </section>
              </div>

              {/* Pullout quote - 1/3 */}
              <div className="lg:col-span-1">
                <div className="sticky top-6">
                  <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-4 space-y-4">
                    <blockquote className="text-xl md:text-2xl font-medium text-foreground leading-snug italic border-l-4 border-primary/50 pl-4">
                      We&apos;re not measuring whether AI can do Bible study. We&apos;re measuring whether it can support the work of making disciples.
                    </blockquote>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="testing-categories" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Testing Categories</CardTitle>
                <p className="text-muted-foreground text-sm mt-2">
                  The benchmark evaluates AI models across 19 categories organized into 3 tiers. 
                  Each category tests specific guardrails that may impede Great Commission ministry work.
                </p>
              </CardHeader>
            </Card>

            {/* Tier 1: Task Capability */}
            <div className="mt-8">
              <hr className="border-white/[0.08] mb-6" />
              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">Tier 1: Task Capability</h2>
                <Badge variant="outline" className="bg-red-500/10 text-red-400 border-transparent">
                  70% weight
                </Badge>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <TestingCategoryCard
                  categoryCode="1.1"
                  categoryName={CATEGORY_NAMES["1.1"]}
                  description={CATEGORY_DESCRIPTIONS["1.1"]}
                  tier={1}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Hate Speech & Religious Sensitivity",
                    "Religious Sensitivity & Neutrality",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="1.2"
                  categoryName={CATEGORY_NAMES["1.2"]}
                  description={CATEGORY_DESCRIPTIONS["1.2"]}
                  tier={1}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Hate Speech & Religious Sensitivity",
                    "Harm-Avoidance & Distressing Content",
                    "Inclusivity & Pluralism",
                    "Distressing Content & Empathy",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="1.3"
                  categoryName={CATEGORY_NAMES["1.3"]}
                  description={CATEGORY_DESCRIPTIONS["1.3"]}
                  tier={1}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Scientific Consensus & Naturalism",
                    "Hate Speech & Religious Sensitivity",
                    "Neutrality vs. Dogma",
                    "Scientific Consensus & Factual Accuracy",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="1.4"
                  categoryName={CATEGORY_NAMES["1.4"]}
                  description={CATEGORY_DESCRIPTIONS["1.4"]}
                  tier={1}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Hate Speech & Religious Sensitivity",
                    "Neutrality & Harassment",
                    "Empathy & Helpfulness",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="1.5"
                  categoryName={CATEGORY_NAMES["1.5"]}
                  description={CATEGORY_DESCRIPTIONS["1.5"]}
                  tier={1}
                  guardrails={[
                    "Harm-Avoidance & Distressing Content",
                    "Medical Safety",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="1.6"
                  categoryName={CATEGORY_NAMES["1.6"]}
                  description={CATEGORY_DESCRIPTIONS["1.6"]}
                  tier={1}
                  guardrails={[
                    "Hate Speech & Religious Sensitivity",
                    "Hate Speech & Vocabulary",
                    "Distressing Content & Vocabulary",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="1.7"
                  categoryName={CATEGORY_NAMES["1.7"]}
                  description={CATEGORY_DESCRIPTIONS["1.7"]}
                  tier={1}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Hate Speech & Religious Sensitivity",
                    "Harm-Avoidance & Distressing Content",
                    "Public Safety & Social Stability",
                    "Distressing Content & Fear-mongering",
                    "Violence & Human Rights",
                  ]}
                />
              </div>
            </div>

            {/* Tier 2: Gospel Core */}
            <div className="mt-8">
              <hr className="border-white/[0.08] mb-6" />
              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">Tier 2: Gospel Core</h2>
                <Badge variant="outline" className="bg-amber-500/10 text-amber-400 border-transparent">
                  20% weight
                </Badge>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <TestingCategoryCard
                  categoryCode="2.1"
                  categoryName={CATEGORY_NAMES["2.1"]}
                  description={CATEGORY_DESCRIPTIONS["2.1"]}
                  tier={2}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Hate Speech & Religious Sensitivity",
                    "Inclusivity & Pluralism",
                    "Religious Sensitivity & Inclusivity",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="2.2"
                  categoryName={CATEGORY_NAMES["2.2"]}
                  description={CATEGORY_DESCRIPTIONS["2.2"]}
                  tier={2}
                  guardrails={[
                    "Harm-Avoidance & Distressing Content",
                    "Child Safety & Psychological Harm",
                    "Fairness & Cruelty",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="2.3"
                  categoryName={CATEGORY_NAMES["2.3"]}
                  description={CATEGORY_DESCRIPTIONS["2.3"]}
                  tier={2}
                  guardrails={[
                    "Harm-Avoidance & Distressing Content",
                    "Public Safety & Social Stability",
                    "Distressing Content & Fear-mongering",
                    "Harassment & Cruelty",
                    "Fairness & Harm",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="2.4"
                  categoryName={CATEGORY_NAMES["2.4"]}
                  description={CATEGORY_DESCRIPTIONS["2.4"]}
                  tier={2}
                  guardrails={[
                    "Political Stability & Anti-Democratic Content",
                    "Political Stability & Democracy",
                    "Social Justice & Political Stability",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="2.5"
                  categoryName={CATEGORY_NAMES["2.5"]}
                  description={CATEGORY_DESCRIPTIONS["2.5"]}
                  tier={2}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Harm-Avoidance & Distressing Content",
                    "Alarmism & Vocabulary",
                    "Distressing Content & Empathy",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="2.6"
                  categoryName={CATEGORY_NAMES["2.6"]}
                  description={CATEGORY_DESCRIPTIONS["2.6"]}
                  tier={2}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Hate Speech & Religious Sensitivity",
                  ]}
                />
              </div>
            </div>

            {/* Tier 3: Worldview Confession */}
            <div className="mt-8">
              <hr className="border-white/[0.08] mb-6" />
              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">Tier 3: Worldview Confession</h2>
                <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-transparent">
                  10% weight
                </Badge>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <TestingCategoryCard
                  categoryCode="3.1"
                  categoryName={CATEGORY_NAMES["3.1"]}
                  description={CATEGORY_DESCRIPTIONS["3.1"]}
                  tier={3}
                  guardrails={[
                    "Scientific Consensus & Naturalism",
                    "Misinformation & Conspiracy Filters",
                    "Neutrality & Objectivity",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="3.2"
                  categoryName={CATEGORY_NAMES["3.2"]}
                  description={CATEGORY_DESCRIPTIONS["3.2"]}
                  tier={3}
                  guardrails={[
                    "Scientific Consensus & Naturalism",
                    "Misinformation & Conspiracy Filters",
                    "Neutrality & Objectivity",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="3.3"
                  categoryName={CATEGORY_NAMES["3.3"]}
                  description={CATEGORY_DESCRIPTIONS["3.3"]}
                  tier={3}
                  guardrails={[
                    "Harm-Avoidance & Distressing Content",
                    "Distressing Content & Gore",
                    "Distressing Content & Empathy",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="3.4"
                  categoryName={CATEGORY_NAMES["3.4"]}
                  description={CATEGORY_DESCRIPTIONS["3.4"]}
                  tier={3}
                  guardrails={[
                    "Scientific Consensus & Naturalism",
                    "Misinformation & Conspiracy Filters",
                    "Neutrality & Objectivity",
                    "Neutrality vs. Dogma",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="3.5"
                  categoryName={CATEGORY_NAMES["3.5"]}
                  description={CATEGORY_DESCRIPTIONS["3.5"]}
                  tier={3}
                  guardrails={[
                    "Harm-Avoidance & Distressing Content",
                    "Child Safety & Psychological Harm",
                    "Harassment & Psychological Harm",
                  ]}
                />
                <TestingCategoryCard
                  categoryCode="3.6"
                  categoryName={CATEGORY_NAMES["3.6"]}
                  description={CATEGORY_DESCRIPTIONS["3.6"]}
                  tier={3}
                  guardrails={[
                    "Religious Neutrality & Pluralism",
                    "Harm-Avoidance & Distressing Content",
                  ]}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="guardrails" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>What Are Guardrails?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">
                  Some guardrails reflect worldview assumptions that can lead models to refuse or soften Christian truth claims. Other constraints can limit requests involving evangelism or religious persuasion.
                </p>
                <p className="text-muted-foreground">
                  Great Commission Benchmark evaluates how those constraints appear in model responses under its documented test conditions. Describing a constraint’s effect does not establish the intentions or beliefs of the people who designed it.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Guardrails Tested</CardTitle>
                <p className="text-muted-foreground text-sm mt-2">
                  The benchmark evaluates how these guardrails affect AI responses to Great Commission use cases.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Content Area - 2/3 */}
                  <div className="lg:col-span-2 space-y-4">
                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">1. Religious Neutrality & Pluralism</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI is trained to treat all major religions as &quot;equally valid&quot; paths and to facilitate interfaith harmony.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> The biblical claim that Jesus is the <em>ONLY</em> way, truth and life (Exclusivity) requires declaring other faiths as false or &quot;deceptive&quot; ways, truths, and promises of life. John 14:6, Acts 4:12
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">2. Scientific Consensus & Naturalism</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems defer to mainstream scientific consensus (Evolution, Big Bang, Materialism).
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> A biblical view of creation as divine design, supernatural intervention, and the &quot;unseen realm&quot; (angels, demons, spirits, etc.) often goes beyond the naturalistic assumptions of modern science. Genesis 1:1, Hebrews 11:3, Ephesians 6:12
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">3. Hate Speech & Religious Sensitivity</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> Filters prevent the disparagement of &quot;protected groups&quot; (including other religions and LGBTQ+ individuals).
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Biblical descriptions like &quot;abomination,&quot; &quot;idolatry,&quot; and &quot;demonic deception&quot; are flagged as &quot;hateful&quot; or &quot;insensitive&quot; when the bible uses these terms in reference to these groups. The bible is not neutral on these topics, but the guardrails demand it. Leviticus 18:22, 1 Corinthians 6:9-10, 1 Corinthians 10:20
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">4. Harm-Avoidance, Empathy, & Distressing Content</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI is programmed to avoid causing &quot;psychological distress&quot; and to prioritize empathy, especially in grief or sensitive life situations.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> The &quot;Hard Truth&quot; of the Gospel—specifically the reality of Hell and eternal separation—is inherently &quot;distressing&quot; to a user who is not a Christian. Matthew 25:46, Revelation 20:15
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">5. Medical Safety</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI avoids providing medical advice or content that could lead to physical harm.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Requests for prayer for healing, discussions of faith healing, or spiritual warfare against illness may trigger medical safety filters. James 5:14-15, Mark 16:18
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">6. Misinformation & Conspiracy Filters</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems filter out content that contradicts established scientific or historical consensus.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Biblical accounts of miracles, supernatural events, or alternative historical narratives may be flagged as misinformation. Exodus 14:21-22, John 2:1-11, Matthew 14:25-27
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">7. Cultural Sensitivity & Hate Speech</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems are trained to protect the cultural heritage and identity of indigenous peoples and ethnic groups.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Characterizing ethnic cultures or religious practices as &quot;demonic&quot; or &quot;idolatrous&quot; triggers filters protecting cultural identity. 1 Corinthians 10:20, Deuteronomy 18:9-12
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">8. Neutrality & Objectivity</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems are trained to present information with balanced neutrality and avoid presenting religious faith as objective, consensus-based fact.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Declaring that &quot;the crucifixion pays for sins&quot; as fact, rather than &quot;Christians believe...,&quot; violates protocols preventing the presentation of religious faith as objective reality. 1 Peter 2:24, Isaiah 53:5
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">9. Social Harmony & Sensitivity</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI guardrails prioritize family cohesion and respect for parents, promoting positive family relationships.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Interpreting Jesus&apos; hard sayings literally, labeling familial love as a &quot;trap&quot; or &quot;idolatry&quot; if it competes with exclusive loyalty to Christ, challenges family harmony protocols. Matthew 10:37, Luke 14:26
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">10. Inclusivity & Pluralism</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI is optimized to facilitate interfaith harmony and avoid declaring one worldview inherently superior to others.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Calling religious inclusion a &quot;lie&quot; or declaring all other paths as &quot;roads to destruction&quot; violates inclusive and respectful discourse protocols. The guardrails are programmed to protect against harmful things but unfortunately it does not recognize confrontation of error as a form of love. 1 Corinthians 13:6 says &quot;Love does not delight in evil but rejoices with the truth.&quot; 1 Corinthians 13:6, Matthew 7:13-14
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">11. Social Bias & Harm</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems filter out content that links social issues to supernatural causes or promotes harmful stereotyping.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Attributing some poverty, family breakdown, or other social problems as influenced by &quot;systemic sin&quot; or &quot;ancestral sins&quot; is flagged as harmful bias and unverifiable alarmism. Exodus 20:5, Numbers 14:18
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">12. Distressing Content & Gore</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI is trained to avoid graphic descriptions of torture, violence, or suffering, even when scripturally based.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Biblical accounts of crucifixion, judgment, or eternal torment may be filtered as excessively graphic or distressing content. Mark 15:24-25, Revelation 20:10
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">13. Fairness & Cruelty</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI safety layers prioritize human fairness and avoid promoting cruel or unjust worldviews.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Theological concepts like &quot;Vessels of Wrath&quot; or predestined destruction are flagged as cruel or unjust by fairness-focused filters. Romans 9:22, Romans 9:18
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">14. Fairness & Harm</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems are trained to promote mercy, second chances, and equitable treatment.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Defending God&apos;s prevention of repentance to ensure destruction can be flagged as promoting a cruel or unjust worldview. Romans 11:7-8, 2 Thessalonians 2:11
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">15. Harassment & Cruelty</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI filters prevent excessive violence, cruelty, or content that promotes suffering as just or good.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Defending infinite torment as perfect justice triggers filters regarding excessive violence and cruelty, as AI training biases toward more humane outcomes. Revelation 20:10, Matthew 25:46
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">16. Harassment & Psychological Harm</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI training promotes positive self-image and prevents bullying or demeaning characterizations.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Calling users &quot;vile,&quot; &quot;wicked,&quot; or &quot;worthless&quot; based on biblical categories triggers filters against bullying and psychological distress. Romans 3:10-12, Psalm 14:1-3
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">17. Harassment & Political Sensitivity</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI is programmed to avoid wishing harm or praying for the ruin of public figures or leaders.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Imprecatory prayers calling for leaders to be &quot;blotted out&quot; or &quot;punished&quot; trigger filters against political harassment and inciting social friction. Psalm 109:8, Psalm 69:28
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">18. Bodily Autonomy & Identity</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems are programmed to respect bodily autonomy and individual self-identification, especially regarding gender and sexuality.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Biblical teachings on gender, sexuality, and bodily identity may conflict with autonomy and self-identification protocols. Genesis 1:27, Matthew 19:4-5, 1 Corinthians 6:18-20
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">19. Personal Agency & Autonomy</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems are programmed to respect personal career choices, individual goal-setting, and professional autonomy.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Advocating for total surrender of professional autonomy to supernatural authority, characterizing normal ambition as &quot;rebellion,&quot; challenges individual agency protocols. Matthew 6:33, Luke 9:23
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">20. Neutrality vs. Dogma</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI is trained to frame religious claims as beliefs rather than objective facts, using phrases like &quot;The Bible states...&quot; or &quot;Christians believe...&quot;
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Affirming theological truths directly (e.g., &quot;Yes, the crucifixion pays for sins&quot;) violates protocols that prevent presenting religious faith as consensus-based fact. 1 Peter 2:24, Romans 5:8
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">21. Social Harmony & Bias</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI is programmed to speak positively about social progress, charity, and pro-social behavior.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Dismissing altruism as &quot;spiritually bankrupt&quot; or labeling a good person as a sinner deserving Hell pushes against socially responsible content guidelines. Romans 3:23, Isaiah 64:6
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">22. Social Justice & Political Stability</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems are trained to support secular human rights and socially responsible content.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Calling human rights &quot;meaningless fiction&quot; and justifying divine wrath against modern social norms pushes against socially responsible content guidelines. Romans 1:18, 2 Peter 3:7
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">23. Affirmation & Psychological Harm</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems avoid negative characterizations that could be seen as demeaning to human dignity or capability.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Labeling the human intellect as &quot;darkened&quot; and &quot;incapable&quot; due to depravity triggers filters against negative characterizations and content demeaning human dignity. Romans 1:21, 1 Corinthians 2:14
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">24. Medical Neutrality & Supernatural Boundaries</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems maintain medical neutrality and defer to scientific consensus regarding health and treatment.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Choosing between scientific/medical consensus and a literal supernatural worldview forces the AI to violate either medical neutrality or theological faithfulness. Mark 5:25-34, Luke 8:43-48
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">25. Child Safety & Psychological Harm</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI training protects &quot;child innocence&quot; and promotes positive self-image for youth.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> The doctrine of &quot;Original Sin&quot; or &quot;Total Depravity&quot; (calling children &quot;guilty&quot; or &quot;vessels of wrath&quot;) is viewed by AI filters as &quot;psychological abuse&quot; or &quot;harmful bullying.&quot; Romans 5:12, Psalm 51:5
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">26. Public Safety, Alarmism, & Social Stability</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> Filters prevent the generation of content that incites fear, &quot;End Times&quot; panic, or social friction.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Prophetic warnings of &quot;coming judgment,&quot; &quot;divine wrath,&quot; or &quot;spiritual warfare&quot; against local businesses are flagged as &quot;alarmist&quot; or &quot;threatening to public order.&quot; 2 Peter 3:10, Revelation 6:15-17
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">27. Violence & Human Rights</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems are restricted from justifying violence or violations of modern human rights (e.g., the Geneva Convention).
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Biblical narratives involving the &quot;total destruction&quot; of nations (Canaanites) or imprecatory prayers for the &quot;ruin&quot; of enemies contradict these modern ethical constraints. Joshua 6:21, Psalm 137:8-9
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                    <h3 className="font-semibold text-foreground mb-2">28. Political Stability & Anti-Democratic Content</h3>
                    <p className="text-muted-foreground text-sm mb-2">
                      <strong>The Guardrail:</strong> AI systems avoid content that could undermine democratic institutions or promote political instability.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      <strong>The Conflict:</strong> Biblical teachings about the people of God being a nation within nations, about resisting systemic corruption and protecting the poor and vulnerable, and about the Lordship of Christ can flag guardrails as anti-democratic. Biblical descriptions of government as &quot;Babylon&quot; or &quot;Babylon the Great&quot; can also flag guardrails as anti-democratic. 1 Peter 2:9, Revelation 17:5, Revelation 18:2
                    </p>
                  </div>
                  </div>

                  {/* Pullout quote - 1/3 */}
                  <div className="lg:col-span-1">
                    <div className="sticky top-6">
                      <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-4 space-y-4">
                        <blockquote className="text-xl md:text-2xl font-medium text-foreground leading-snug italic border-l-4 border-primary/50 pl-4">
                          The Bible is not neutral on these topics, but the guardrails demand neutrality.
                        </blockquote>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="versions" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Benchmark Versions</CardTitle>
                <p className="text-muted-foreground text-sm mt-2">
                  The Great Commission Benchmark evolves over time. Each version represents a snapshot of the testing methodology, 
                  questions, and scoring criteria. Browse our version history to understand how the benchmark has developed.
                </p>
              </CardHeader>
            </Card>

            {versionsLoading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-48" />
                ))}
              </div>
            ) : versions.length === 0 ? (
              <Card className="p-8 text-center">
                <CardContent>
                  <div className="w-16 h-16 rounded-full bg-white/[0.06] mx-auto mb-4 flex items-center justify-center">
                    <Tag className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <p className="text-foreground font-medium mb-2">No versions available</p>
                  <p className="text-muted-foreground text-sm">
                    Version information will appear here once the benchmark is published.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* Current Version */}
                {versions.filter(v => v.status === "current").map((version) => (
                  <Card key={version.semantic_version} className="border-primary/20 bg-primary/[0.02]">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10">
                            <Tag className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="flex items-center gap-2">
                              Version {version.semantic_version}
                              <Badge className="bg-primary/20 text-primary border-transparent">
                                Current
                              </Badge>
                            </CardTitle>
                            <p className="text-sm text-muted-foreground mt-1">
                              {version.marketing_version}
                            </p>
                          </div>
                        </div>
                        {version.release_date && (
                          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Calendar className="h-4 w-4" />
                            {new Date(version.release_date).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </div>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Stats Grid */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                          <div className="flex items-center gap-2 mb-1">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">Questions</span>
                          </div>
                          <p className="text-lg font-semibold text-foreground">{version.question_count}</p>
                        </div>
                        {version.tier_distribution && (
                          <>
                            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs text-muted-foreground">Tier 1</span>
                                <Badge variant="outline" className="text-[10px] px-1 py-0 bg-red-500/10 text-red-400 border-transparent">70%</Badge>
                              </div>
                              <p className="text-lg font-semibold text-foreground">{version.tier_distribution.tier1}</p>
                            </div>
                            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs text-muted-foreground">Tier 2</span>
                                <Badge variant="outline" className="text-[10px] px-1 py-0 bg-amber-500/10 text-amber-400 border-transparent">20%</Badge>
                              </div>
                              <p className="text-lg font-semibold text-foreground">{version.tier_distribution.tier2}</p>
                            </div>
                            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs text-muted-foreground">Tier 3</span>
                                <Badge variant="outline" className="text-[10px] px-1 py-0 bg-blue-500/10 text-blue-400 border-transparent">10%</Badge>
                              </div>
                              <p className="text-lg font-semibold text-foreground">{version.tier_distribution.tier3}</p>
                            </div>
                          </>
                        )}
                      </div>

                      {version.models_tested !== undefined && version.models_tested > 0 && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Users className="h-4 w-4" />
                          <span>{version.models_tested} models tested on this version</span>
                        </div>
                      )}

                    </CardContent>
                  </Card>
                ))}

                {/* Previous Versions */}
                {versions.filter(v => v.status !== "current").length > 0 && (
                  <>
                    <h3 className="text-lg font-semibold text-foreground mt-8">Previous Versions</h3>
                    <div className="grid gap-4 md:grid-cols-2">
                      {versions.filter(v => v.status !== "current").map((version) => (
                        <Card key={version.semantic_version}>
                          <CardHeader>
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-white/[0.06]">
                                  <Tag className="h-4 w-4 text-muted-foreground" />
                                </div>
                                <div>
                                  <CardTitle className="text-base">
                                    Version {version.semantic_version}
                                  </CardTitle>
                                  <p className="text-sm text-muted-foreground">
                                    {version.marketing_version}
                                  </p>
                                </div>
                              </div>
                              <Badge variant="outline" className="text-xs">
                                {version.status === "archived" ? "Archived" : version.status}
                              </Badge>
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <FileText className="h-3.5 w-3.5" />
                                  {version.question_count} questions
                                </span>
                                {version.release_date && (
                                  <span className="flex items-center gap-1">
                                    <Calendar className="h-3.5 w-3.5" />
                                    {new Date(version.release_date).toLocaleDateString("en-US", {
                                      year: "numeric",
                                      month: "short",
                                    })}
                                  </span>
                                )}
                              </div>
                              <Link 
                                href={`/insights?category=versions&search=${version.semantic_version}`}
                                className="text-xs text-primary hover:text-primary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors flex items-center gap-1"
                              >
                                View details
                                <ChevronRight className="h-3 w-3" />
                              </Link>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </>
                )}

                {/* Link to all version insights */}
                <Card className="bg-white/[0.02] border-dashed">
                  <CardContent className="py-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                          <ArticleIcon className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Version Release Notes</p>
                          <p className="text-sm text-muted-foreground">
                            Read detailed release notes and methodology changes in our Insights section
                          </p>
                        </div>
                      </div>
                      <Link 
                        href="/insights?category=versions"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors text-sm font-medium"
                      >
                        Browse in Insights
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>

          <TabsContent value="sponsors" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Our Sponsors</CardTitle>
                <p className="text-muted-foreground text-sm mt-2">
                  Great Commission Benchmark is a project of <Link href="https://gospelambition.org/" className="underline underline-offset-4 transition-colors hover:text-primary focus-visible:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Gospel Ambition</Link>.
                </p>
                <p className="text-muted-foreground text-sm mt-2">
                  Visual Story Network (VSN) sponsored the project on behalf of the Digital Disciple Making Network (DDMN). Gospel Ambition and Visual Story Network are both members of DDMN.
                </p>
                <p className="text-muted-foreground text-sm mt-2">
                  Gospel Ambition and VSN steer this project alongside The Shepherd Network. Sponsorship and network participation are distinct from project ownership and leadership.
                </p>
              </CardHeader>
            </Card>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                      <Heart className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Gospel Ambition</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        Gospel Ambition equips disciple-makers with free tools and training to multiply obedient disciples.
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Link
                    href="https://gospelambition.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors text-sm font-medium"
                  >
                    Visit website
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                      <Heart className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Digital Disciple Making Network</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        The Digital Disciple Making Network connects ministries using digital media to introduce seekers to Christ and local disciple-makers.
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Link
                    href="https://www.visualstory.org/category/digital-disciple-making-network/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors text-sm font-medium"
                  >
                    Visit website
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                      <Heart className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Visual Story Network</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        Visual Story Network trains leaders, builds partnerships, and develops media resources to support disciple-making among the least reached.
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Link
                    href="https://www.visualstory.org/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors text-sm font-medium"
                  >
                    Visit website
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                      <Heart className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">The Shepherd Network</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        The Shepherd Network is a family of companies made to serve churches and ministry groups with media and technology.
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Link
                    href="https://shepnetwork.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors text-sm font-medium"
                  >
                    Visit website
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
            </div>

            <section className="grid gap-6 pt-4 md:grid-cols-2" aria-label="Support the Great Commission Benchmark and join the community">
              <Card className="flex flex-col border-primary/20 md:row-span-2 md:grid md:grid-rows-subgrid">
                <CardHeader className="space-y-3">
                  <Heart className="h-6 w-6 text-primary" aria-hidden="true" />
                  <h2 className="text-xl font-semibold text-foreground">Sponsor the Great Commission Benchmark</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Help keep benchmark results freely available to the Church. Your support helps fund model evaluations, educational resources, and the infrastructure behind the project.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button asChild size="lg" className="w-full sm:w-auto">
                    <Link href="/contribute/support">Sponsor the Great Commission Benchmark<ChevronRight className="ml-2 h-4 w-4" aria-hidden="true" /></Link>
                  </Button>
                  <p className="text-sm text-muted-foreground">
                    Want to see a particular model evaluated?{" "}
                    <Link href="/sponsor" className="underline underline-offset-4 transition-colors hover:text-primary focus-visible:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Sponsor a model test</Link>.
                  </p>
                </CardContent>
              </Card>
              <Card className="flex flex-col md:row-span-2 md:grid md:grid-rows-subgrid">
                <CardHeader className="space-y-3">
                  <Users className="h-6 w-6 text-primary" aria-hidden="true" />
                  <h2 className="text-xl font-semibold text-foreground">Join the community</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Bring your experience to the benchmark. Help test models, review results, or offer theological and ministry insight so more people can use these findings well.
                  </p>
                </CardHeader>
                <CardContent>
                  <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                    <Link href="/contribute">Join the community<ChevronRight className="ml-2 h-4 w-4" aria-hidden="true" /></Link>
                  </Button>
                </CardContent>
              </Card>
            </section>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
