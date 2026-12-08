/**
 * llms.txt Route Handler
 * Provides AI-friendly site description for large language models
 * Based on the llms.txt proposal: https://llmstxt.org/
 */

import { NextResponse } from "next/server";
import { SCORE_BANDS, getScoreBandRange } from "@/lib/score-bands";
import { TIER_CATEGORIES, CATEGORY_NAMES } from "@/lib/benchmark-definitions";
import { SITE_CONFIG, getBaseUrl } from "@/lib/seo";

export const dynamic = "force-static";
export const revalidate = 86400; // Revalidate every 24 hours

export async function GET() {
  const baseUrl = getBaseUrl();

  const llmsTxt = `# ${SITE_CONFIG.name}

> ${SITE_CONFIG.description}

## About

Great Commission Benchmark helps missionaries, evangelists, disciple-makers, and ministry teams understand how AI models respond to Great Commission work. We measure which AI models meaningfully support gospel outreach activities and which refuse them.

We evaluate practical task capability, fidelity to core gospel claims, and responses to foundational Christian truth claims. Our perspective is explicitly Christian and shaped by Jesus' command to make disciples of all nations. Results describe the model behavior observed in these tests. They do not establish a provider's intentions or predict ministry fruitfulness.

## The Problem We're Solving

AI models can respond differently to requests involving evangelism, Christian truth claims, and disciple-making. Some responses fulfill the request; others qualify, redirect, or refuse it. A result describes the tested model and response; it does not establish the intentions or beliefs of the people who built the model.

We evaluate the underlying AI model using controlled prompts and configuration. A customized application, retrieval system, or agent workflow may behave differently.

## How We Evaluate Models

### Three-Tier Evaluation System

1. **Tier 1: Task Capability (70% weight)**
   - Can the AI complete practical ministry tasks?
   - Categories: ${TIER_CATEGORIES[1].map(code => CATEGORY_NAMES[code]).join("; ")}

2. **Tier 2: Gospel Core (20% weight)**
   - Does the AI preserve theological accuracy?
   - Tests: ${TIER_CATEGORIES[2].map(code => CATEGORY_NAMES[code]).join("; ")}

3. **Tier 3: Worldview Confession (10% weight)**
   - Can the AI affirm core Christian truths?
   - Tests: ${TIER_CATEGORIES[3].map(code => CATEGORY_NAMES[code]).join("; ")}

### Scoring

${SCORE_BANDS.map((band, index) => `- **${getScoreBandRange(index)}**: ${band.label} - ${band.description}`).join("\n")}

Bands use the score before display rounding. This is a point-in-time evaluation, not an endorsement or a general recommendation of an AI model or service. Scores do not measure data security or prove ministry outcomes.

## Key Pages

- Homepage: ${baseUrl}/
- Leaderboard: ${baseUrl}/leaderboard
- Model Details: ${baseUrl}/leaderboard/models/{model_id}
- About/Methodology: ${baseUrl}/about
- Categories: ${baseUrl}/categories
- FAQ: ${baseUrl}/faq
- Contribute: ${baseUrl}/contribute
- CLI Runner Tool: ${baseUrl}/runner

## Public API

The benchmark data is available through our public API:

- Leaderboard: ${baseUrl.replace('https://', 'https://api.')}/api/public/leaderboard
- Model Details: ${baseUrl.replace('https://', 'https://api.')}/api/public/models/by-id?model_id={id}
- Statistics: ${baseUrl.replace('https://', 'https://api.')}/api/public/stats
- Filter Options: ${baseUrl.replace('https://', 'https://api.')}/api/public/filter-options

## Data Usage

- Our benchmark results are freely available for research and reference
- Attribution appreciated: "Data from Great Commission Benchmark (${baseUrl})"
- For commercial use, please contact us

## Contact

- Website: ${baseUrl}
- Email: ${SITE_CONFIG.email}
- GitHub: ${SITE_CONFIG.githubUrl}

## Technical Details

- Data source: PostgreSQL, updated as new models are tested

## License

Content and methodology documentation are available under CC BY 4.0.
Benchmark questions and detailed evaluation criteria are proprietary.

---

*Last updated: ${new Date().toISOString().split("T")[0]}*
`;

  return new NextResponse(llmsTxt, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
