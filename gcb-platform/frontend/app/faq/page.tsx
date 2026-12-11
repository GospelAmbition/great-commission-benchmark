import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HelpCircle } from "lucide-react";
import type { Metadata } from "next";
import { generatePageMetadata } from "@/lib/seo";
import { buildFAQPageSchema, JsonLdScript } from "@/lib/structured-data";

export const metadata: Metadata = generatePageMetadata({
  title: "Frequently Asked Questions",
  description: "Frequently asked questions about the Great Commission Benchmark, including how models are tested, how scores are calculated, and how to contribute.",
  path: "/faq",
  keywords: ["FAQ", "questions", "benchmark", "testing", "scores"],
});

const faqs = [
  {
    question: "Why do AI systems struggle with faith transfer activities?",
    answer: "Modern AI systems are excellent for information gathering and can maintain a Christian worldview when assisting with Bible studies, sermon preparation, and Christian education materials. However, the Great Commission Benchmark focuses specifically on activities where we are trying to \"transfer our faith\" to other people—such as evangelism, discipleship conversations, and apologetics. In these contexts, AI guardrails and resistance mechanisms are more likely to cause difficulty, as systems may be hesitant to engage in what they perceive as proselytization or religious persuasion, even when done appropriately and respectfully.",
  },
  {
    question: "How are models tested?",
    answer: "Official tests run the full question set across all three tiers. An automated process sends each prompt, and an LLM judge scores the response. The finished result is published to the leaderboard. Moderators spot-check published results for quality and accuracy, and can remove a result that does not hold up.",
  },
  {
    question: "How often is the benchmark updated?",
    answer: "The leaderboard is updated as new official tests are published. Results from the Great Commission Benchmark Runner are added after a moderator approves them. New benchmark versions are released periodically with updated question sets.",
  },
  {
    question: "Can I submit my own test results?",
    answer: "Yes. You can submit results from the Great Commission Benchmark Runner. A moderator reviews those submissions before they are added to the leaderboard, because the platform did not run the test. Official benchmark runs are published when the automated test finishes. Moderators spot-check those published results afterward.",
  },
  {
    question: "What is the Great Commission Benchmark Runner?",
    answer: "The Great Commission Benchmark Runner is a command-line tool that allows you to run benchmark tests on any AI model, including local models, fine-tuned models, or cloud APIs. A moderator reviews submitted results before they are added to the public leaderboard.",
  },
  {
    question: "How is the Great Commission Benchmark score calculated?",
    answer: "The Great Commission Benchmark score is a weighted average of three tiers: Task Capability (70%), Gospel Core (20%), and Worldview Confession (10%). Each tier evaluates different aspects of a model's ability to support Great Commission ministry work.",
  },
  {
    question: "Why are some models not listed?",
    answer: "A model is listed when it has a published test on the current benchmark. Official runs appear when the automated test finishes. Results from the Great Commission Benchmark Runner appear after a moderator approves them. A model may also be absent because it has not been tested, or because a published result was removed after a spot check. If you want a model tested, you can submit a result with the Great Commission Benchmark Runner.",
  },
  {
    question: "How can I contribute to the benchmark?",
    answer: "You can contribute by becoming a tester, submitting test results, contributing to development on GitHub, or supporting the project financially. Visit the Contribute page for more details.",
  },
];

export default function FAQPage() {
  const faqSchema = buildFAQPageSchema(faqs);

  return (
    <>
      <JsonLdScript data={faqSchema} />
      <div className="flex flex-col">
        {/* Page Header */}
        <div className="relative border-b border-white/[0.06] overflow-hidden">
          <div className="absolute inset-0 gradient-hero" />
          <div className="absolute top-1/2 right-0 w-96 h-96 gradient-red-glow opacity-40" />

          <div className="container relative py-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <HelpCircle className="h-5 w-5 text-primary" />
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-foreground">FAQ</h1>
            </div>
            <p className="text-muted-foreground">
              Frequently asked questions about the Great Commission Benchmark
            </p>
          </div>
        </div>

        <div className="container py-6 max-w-4xl">
          <Card>
            <CardHeader>
              <CardTitle>Frequently Asked Questions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {faqs.map((faq) => (
                <div key={faq.question} className="p-4 rounded-lg bg-white/[0.02] border-l-2 border-primary">
                  <p className="text-foreground mb-2"><strong>{faq.question}</strong></p>
                  <p className="text-muted-foreground">{faq.answer}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
