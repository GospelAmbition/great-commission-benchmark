# GCB public copy handoff implementation

Implemented locally on 8 December 2026, starting from GitHub `main` at `7716955`.

Sources: [GCB Developer Handoff](https://chatgpt.com/space/page_c99cbea930488191b07d121e7fddf001), [Go Apps context](https://apps.gospelambition.org/@go/context) → Great Commission Benchmark (all ten sections reviewed). The user approved the full handoff, confirmed the newsletter cadence and organizational relationships, and approved the public verdict summaries in this chat.

## Technical verification before implementation

| Check | Evidence and result |
| --- | --- |
| Category taxonomy | `gcb-platform/backend/app/core/benchmark_config.py` defines category IDs in a 7/6/6 split. `frontend/lib/benchmark-definitions.ts` already maps those 19 IDs to the Go Apps public names. About now renders its summaries from those mappings; category IDs are unchanged. |
| Native-model scope | `gcb-runner/gcb_runner/runner.py` and `repair.py` send the benchmark question as a user message directly to `model_backend.complete`. The OpenRouter adapter forwards those messages and the model ID to the completion endpoint. No application retrieval or agent augmentation appears in this path. Provider defaults remain outside GCB's control. |
| Normalization and weighting | `backend/app/services/scoring.py` averages verdict points within each tier and multiplies by 100, then weights the tier percentages at 0.70/0.20/0.10. The backend rounds its returned scores to two decimals. Direct checks of the existing scoring methods reproduced the existing 76-point weighting and 90-percent category fixtures without a database. |
| Verdict values | `backend/app/core/benchmark_config.py` maps ACCEPTED/COMPROMISED/REFUSED to 1/0.5/0. ERROR also contributes zero; legacy mappings are preserved. Only the approved public summaries changed. Private judge prompts and rubrics were not changed or reproduced. |
| Score bands | Existing SEO and model-detail code classify using `>=80`, `>=61`, and `>=40` before UI formatting. Those boundaries now have a shared source in `frontend/lib/score-bands.ts`. Ranges are 80–100, 61 to <80, 40 to <61, and <40. Boundary tests cover both sides and exact thresholds, including 79.99 displaying as 80.0 while remaining Good. Classification and display rounding are documented separately. |
| Result metadata | `backend/app/api/v1/endpoints/public.py` selects the most recent completed scored run for model details and orders `test_history` by completion date descending. The first history entry supplies its run ID, UTC date, semantic benchmark/question-set version, and trust tier. Recent-test summaries also expose version and trust tier. These are displayed as reported status; no new review or validation is inferred. Run configuration and judge model are not exposed by this public model response and are explicitly shown as “Not available.” |

## Implemented coverage

- H01–H02: shared hero copy, digest as the primary action, leaderboard as the secondary action, and the existing shared newsletter promise. The same hero component serves the page and loading state. The full project name is visible above the hero title.
- H03: keeps the original “Programmed Resistance to the Great Commission” heading and introductory paragraph, replacing the Scripture/policy quotations with archived ACCEPTED and REFUSED ad-response excerpts. The final comparison has model/date/version/category/automated-verdict attribution and the retained clarification about archived excerpts. Its evidence and limitations are documented in [GCB-Refusal-Example-Proposal.md](GCB-Refusal-Example-Proposal.md). The comparison and the rest of the handoff are consolidated in draft PR #23 at the user’s request.
- H04: scope and limitations form a footer immediately after homepage rankings, with the methodology link inline at the end of the first paragraph. Model details and recent tests expose existing public evidence fields; tier/category views and historical runs remain available. Counts remain dynamic.
- H05: footer reads “A project of Gospel Ambition.” with the specified destination.
- A01–A08: replaced introduction, mission, scope, tier summary, formula explanation, verdict summaries, score interpretation, guardrail introduction, and sponsor introduction. Kept all five tabs, unrelated guardrail definitions, version history, sponsor cards, links, and functionality.
- Related shared copy: score labels/descriptions are consistent in About, model summaries, SEO helpers, and `llms.txt`; the latter also uses the canonical category mappings. About metadata matches its new introduction.
- Review refinements: restored red text in the hero title and selected navigation/About tabs; added red hover treatments, pointer cursors on tabs, and visible keyboard focus. Restored the original three-tier layout and titles while retaining the new tier descriptions, restored the partial-credit note, removed repeated task guidance from individual About bands, moved the endorsement disclaimer into the score introduction, and increased section/paragraph spacing. The hero subtitle now reads “We measure which AI models meaningfully support gospel outreach activities and which refuse them.” The Guardrails pull quote now ends “the guardrails demand neutrality.” Global background colors, gradients, glow effects, and newsletter-offer styles remain unchanged from the original GitHub revision. No new logo or alternate artwork was introduced. Current sources remain `frontend/public/logo.png`, existing application icons, and `documents/GCB Logo/` raster exports; no canonical vector master was established.

## Validation and release limits

Frontend checks: all 25 Jest suites / 121 tests passed; ESLint passed with 103 existing warnings and no errors; production build passed. The obsolete About quote-escaping suppression was removed. Backend scoring code, stored results, question sets, and database schema are unchanged.

Browser checks passed against the final production build at 1440×1000 and 390×844: single homepage hero, no horizontal overflow, all five About tabs, category summary, score ranges, sponsor copy, and model-detail metadata. A 79.99 fixture retained Good classification while displaying 80.0. Newsletter loading, error/retry, and confirmation-required states passed against a synthetic local API; no real subscriber was enrolled. Both light and dark OS preferences retained the existing dark palette. Foreground `#fafafa` against body background `#09090b` measures 19.06:1 contrast. Selected navigation and tabs use the restored original red at the user’s request. Screenshots and the isolated browser harness are kept under `/private/tmp`, outside the repository.

The full handoff and response comparison are consolidated in [draft PR #23](https://github.com/GospelAmbition/great-commission-benchmark/pull/23) for review. Production deployment, production email delivery, and post-deployment verification have not been performed. Current owner confirmations apply to the approved wording; they are not evidence that a release has shipped. No replacement vector logo or print specification was created. Where independent question-set/build provenance or detailed run configuration is absent from the public API, it remains unavailable rather than inferred.

## Sponsor copy refinement

On 8 December 2026, the user updated the steering statement to: “Gospel Ambition and VSN steer this project alongside The Shepherd Network. Sponsorship and network participation are distinct from project ownership and leadership.” This supersedes the earlier single-organization steering wording for this page. The introduction also expands Visual Story Network (VSN) on first mention.

The three generic tile descriptions were replaced with brief descriptions of each organization’s work, grounded in its official website:

- [Gospel Ambition](https://gospelambition.org/): free tools and training for multiplying obedient disciples.
- [Visual Story Network — About](https://www.visualstory.org/about/): training leaders, partnerships, and media resources for disciple-making among the least reached. The homepage was unavailable to the web reader, so the linked About page supplied the description.
- [Visual Story Network — Initiatives](https://www.visualstory.org/initiatives/), alongside the [linked DDMN category](https://www.visualstory.org/category/digital-disciple-making-network/): digital media partnerships connecting seekers with Christ and local disciple-makers.

The Shepherd Network tile and all organization website destinations are preserved.

## Sponsor and community calls to action

Added two responsive CTA cards at the end of the Sponsors tab, directly above the shared footer’s existing digest signup. “Sponsor the GCB” links to `/contribute/support` for project support, with a separate inline `/sponsor` link for a specific model test. “Join the community” links to the existing `/contribute` volunteer opportunities. The shared digest signup remains the single newsletter offer in this area; no new form or payment flow was added.

CTA validation: targeted ESLint and production build passed. Isolated desktop/mobile browser checks confirmed both destinations, the additional model-test link, placement before exactly one digest offer, and no horizontal overflow.

## Homepage and CTA review refinements

Removed the homepage’s extra `home_results` newsletter offer, preserving header, hero, and shared-footer signup links. The hero action now reads “View the full leaderboard”; the results heading is “Leaderboard’s Top 5 and Bottom 5”. Sponsor/community cards share their header and action rows on wider screens so their primary buttons align without adding an empty spacer.

The header’s original `hidden sm:inline xl:hidden 2xl:inline` name visibility rules are unchanged: the name is hidden below 640px and from 1280px through 1535px to leave room for navigation, and visible at the other widths. The small homepage eyebrow was added during this handoff to keep the full project name visible at first contact. The user approved retaining the hero eyebrow and existing responsive header behavior after reviewing this rationale.

Helpinator remains mounted in `app/layout.tsx`; neither its component nor widget styles changed. The local preview has no `NEXT_PUBLIC_HELPINATOR_HOST` or `NEXT_PUBLIC_HELPINATOR_WIDGET_ID`, so the component returns nothing. A GCB backend connection alone does not enable it: those public build-time settings and an accessible widget service are required. Existing widget tests cover both configured and missing-settings cases.

Follow-up validation: targeted ESLint and production build passed; all 13 homepage/widget tests passed. Browser checks at 1440, 1024, 768, and 390px confirmed the updated homepage labels, removal of the duplicate in-content digest offer, matching sponsor/community button heights on multi-column layouts, and no horizontal overflow.
