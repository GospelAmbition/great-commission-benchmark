# Great Commission Benchmark - Backend

FastAPI backend for the Great Commission Benchmark platform.

## Overview

The backend provides:
- RESTful API for all platform functionality
- Benchmark test execution engine
- LLM-as-Judge evaluation system
- Payment processing via Stripe
- Email notifications via Resend
- Moderation workflow management

## Setup

### Prerequisites

- Python 3.11+
- PostgreSQL 15+
- Redis 6+ (optional but strongly recommended for production — see [Redis Cache](#redis-cache) below)
- Virtual environment tool (venv)

### Installation

1. **Create virtual environment:**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Set up database:**
   ```bash
   # Make sure PostgreSQL is running
   # Update DATABASE_URL in .env
   
   # Run migrations
   alembic upgrade head
   ```

5. **Run development server:**
   ```bash
   python main.py
   ```
   This runs Uvicorn on **port 8001** with reload. (Production sets `PORT`; without it we default to 8001.)

   The API will be available at `http://localhost:8001`

6. **Set up initial administrator account:**
   
   The platform uses Google OAuth for authentication. Users are automatically created when they first sign in, but they start with the default "user" role. To set up your initial admin account:
   
   a. **Sign in to the platform** using Google OAuth (this creates your user account)
   
   b. **Promote your account to admin** using the setup script:
      ```bash
      # Activate your virtual environment first
      source venv/bin/activate
      
      # Promote your email to admin
      python scripts/create_admin.py --email your-email@example.com
      
      # Or list all users to find your email
      python scripts/create_admin.py --list-users
      ```
   
   Once you have admin privileges, you can:
   - Access the admin dashboard at `/admin` in the frontend
   - Manage other users via the admin API endpoints
   - Create and manage question sets
   - View system metrics and statistics

## API Documentation

Interactive API documentation is available at:
- **Swagger UI**: `http://localhost:8001/docs`
- **ReDoc**: `http://localhost:8001/redoc`

### API Structure

```
/api
├── /health          # Health check
├── /public          # Public endpoints (leaderboard, models, stats)
├── /user            # Authenticated user endpoints
├── /tests           # Test creation and management
├── /submissions     # CLI submission handling
├── /runner          # Question delivery (API key auth)
├── /newsletter      # Newsletter subscription
├── /payments        # Stripe payment handling
├── /webhooks        # Webhook handlers (Stripe)
├── /moderator       # Moderation queue and reviews
└── /admin           # Admin management endpoints
```

### Authentication

- **Public endpoints**: No authentication required
- **User endpoints**: JWT Bearer token (NextAuth v5 with Google OAuth)
- **Runner endpoints**: User API key authentication (per-user keys stored in database)
- **Admin endpoints**: JWT with admin permission (`can_admin`)

### Rate Limiting

| Endpoint Type | Limit |
|---------------|-------|
| Public API | 100 req/min |
| Authenticated | 300 req/min |
| Questions API | 50 req/hour |

## Project Structure

```
backend/
├── alembic/                  # Database migrations
│   ├── versions/             # Migration files
│   └── env.py               # Alembic configuration
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── endpoints/   # API route handlers
│   │       └── router.py    # API router
│   ├── core/
│   │   ├── auth.py          # Authentication utilities
│   │   ├── cache.py         # Caching utilities
│   │   ├── config.py        # Application settings
│   │   ├── security_headers.py  # Security middleware
│   │   └── validation.py    # Input validation
│   ├── db/
│   │   ├── base.py          # Database connection
│   │   └── models/          # SQLAlchemy models
│   ├── schemas/             # Pydantic schemas
│   └── services/            # Business logic
├── tests/                   # Test suite
├── main.py                  # FastAPI application
└── requirements.txt         # Python dependencies
```

## Database

### Models

| Model | Description |
|-------|-------------|
| `User` | Platform users with permission-based access control |
| `UserAPIKey` | User-generated API keys for Runner CLI access |
| `Model` | AI models available for testing |
| `ModelVersionStats` | Aggregated statistics per model version |
| `QuestionSet` | Benchmark question versions |
| `Question` | Individual test questions with metadata |
| `MethodologyVersion` | Methodology version tracking |
| `TestRun` | Test execution instances |
| `Result` | Individual question results with thought process |
| `ModerationLog` | Review history |
| `CommunitySubmission` | CLI-submitted results |
| `SponsorshipRequest` | Community sponsorship requests |
| `NewsletterSubscriber` | Newsletter subscription management |
| `BlogPost` | Blog posts for insights/articles |
| `BlogCategory` | Blog post categories |
| `VolunteerApplication` | Volunteer application submissions |
| `NotificationPreference` | User notification preferences |
| `StripeConfig` | Encrypted Stripe configuration storage |

### Migrations

Create a new migration:
```bash
alembic revision --autogenerate -m "description"
```

Apply migrations:
```bash
alembic upgrade head
```

Rollback:
```bash
alembic downgrade -1
```

View current revision:
```bash
alembic current
```

### Blog posts: legacy HTML → Markdown

Insights posts live in `blog_posts.content` (and sometimes `excerpt`). Older rows may still store **HTML** from a pre-Markdown CMS. Helpers live in `app/services/blog_html_detection.py` and `app/services/blog_html_to_markdown.py` (uses **markdownify**).

**Audit (read-only)** — list posts whose body/excerpt look like HTML, with a confidence label:

```bash
cd gcb-platform/backend && source venv/bin/activate
python scripts/audit_blog_legacy_html.py
python scripts/audit_blog_legacy_html.py --min-confidence high --json > /tmp/blog-html-report.json
```

**Migrate (dry-run by default)** — print proposed Markdown; add `--apply` to write. Use `--backup-dir` with `--apply` to dump each row’s original `content`/`excerpt` as JSON before overwrite:

```bash
python scripts/migrate_blog_legacy_html_to_markdown.py
python scripts/migrate_blog_legacy_html_to_markdown.py --min-confidence high --ids <uuid>
python scripts/migrate_blog_legacy_html_to_markdown.py --apply --backup-dir ./blog_html_backup
```

Review dry-run output on staging first; complex HTML layouts may need manual cleanup after conversion.

## Redis Cache

The leaderboard and other public caches can be backed by Redis so that data
persists across restarts and deploys — meaning the first user after a deploy
always gets a cached response instead of a cold-start DB query.

**Railway deployment:**

1. In the Railway dashboard, add a **Redis** service to your project.
2. In the backend service's **Variables** tab, add:
   ```
   REDIS_URL=${{Redis.REDIS_URL}}
   ```
   (Railway injects the connection string automatically.)
3. Redeploy. The backend will log `Cache backend: Redis (host:port)` on startup.

**Local development:** Leave `REDIS_URL` unset (or empty) to use the default
in-memory cache. No Redis installation needed locally.

**Fallback behavior:** If `REDIS_URL` is set but Redis is unreachable, cache
operations fail silently and the endpoint falls back to computing data from
the database.

---

## Services

The backend includes the following service modules:

| Service | Description |
|---------|-------------|
| `aggregation` | Leaderboard and statistics aggregation |
| `cache_warmer` | Background cache warming and refresh |
| `email` | Transactional email sending via Resend |
| `judge` | LLM-as-judge evaluation logic |
| `model_sync` | OpenRouter model synchronization |
| `newsletter` | MailerLite newsletter integration |
| `openrouter` | OpenRouter API client |
| `payment` | Stripe payment processing |
| `pricing` | Test pricing calculations |
| `question_management` | Question import and version management |
| `scoring` | Benchmark scoring calculations |
| `storage` | S3-compatible file storage (Railway Storage) |
| `submission_processor` | CLI submission processing |
| `token_counting` | Token counting utilities |

## Testing

Run all tests:
```bash
pytest
```

Run with verbose output:
```bash
pytest -v
```

Run with coverage:
```bash
pytest --cov=app --cov-report=html
```

Run specific test file:
```bash
pytest tests/test_phase_e.py -v
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `CORS_ORIGINS_STR` | Allowed CORS origins (comma-separated) | `localhost` |
| `NEXTAUTH_SECRET` | NextAuth JWT signing secret | Required |
| `OPENROUTER_API_KEY` | OpenRouter API key | Required |
| `OPENROUTER_REFERER` | OpenRouter referer header | Required |
| `STRIPE_SECRET_KEY` | Stripe secret key | Optional |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key | Optional |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret | Optional |
| `PAYMENT_DEV_MODE` | Bypass payment processing (dev only) | `False` |
| `RESEND_API_KEY` | Resend email API key | Optional |
| `EMAIL_FROM` | Transactional email sender (`Name <email>`) | Required if using email |
| `MAILERLITE_FROM` | MailerLite campaign sender (`Name <email>`). Falls back to `EMAIL_FROM` when unset | Optional |
| `MAILERLITE_API_KEY` | MailerLite newsletter API key | Optional |
| `MAILERLITE_GROUP_ID` | MailerLite subscriber group ID (required for API campaign sends) | Optional |
| `MAILERLITE_PROD_GROUP_ID` | MailerLite production newsletter group ID (preferred over `MAILERLITE_GROUP_ID`) | Optional |
| `MAILERLITE_TEST_GROUP_ID` | MailerLite test/QA newsletter group ID | Optional |
| `S3_ACCESS_KEY_ID` | S3-compatible storage access key | Optional |
| `S3_SECRET_ACCESS_KEY` | S3-compatible storage secret | Optional |
| `S3_BUCKET` | Storage bucket name | Optional |
| `S3_ENDPOINT_URL` | Storage endpoint URL | Optional |
| `S3_REGION` | Storage region | `us-east-1` |
| `BACKEND_PUBLIC_URL` | Backend public URL for file proxy | Required if using storage |
| `RECAPTCHA_SECRET_KEY` | Google reCAPTCHA v3 secret key | Optional |
| `RECAPTCHA_ENABLED` | Enable/disable reCAPTCHA verification | `True` |

## Security

### Security Headers

The following security headers are added to all responses:
- `Content-Security-Policy`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security` (HTTPS only)

### Input Validation

- All endpoints use Pydantic schemas for validation
- SQL injection prevented via SQLAlchemy ORM
- Email validation on user inputs
- Length limits on text fields
- Google reCAPTCHA v3 spam protection on newsletter subscriptions

### Monthly newsletter (MailerLite campaigns)

Subscriber import and migration work is tracked in [Newsletter upgrade](../NEWSLETTER_UPGRADE.md).
The admin newsletter screen supports CSV imports with a preview, source tracking,
and protection for existing unsubscribes. Run migrations through `037` before
deploying this feature. Imports save locally and queue MailerLite sync. Set
`NEWSLETTER_SYNC_ENABLED=true` after validating the API key and production group
to run the retry worker (default interval 30 seconds, configurable with
`NEWSLETTER_SYNC_INTERVAL_SECONDS`). The admin screen's connection check makes
read-only API calls; its retry and recheck actions queue work without sending mail.

The subscriber tab also imports contacts from the configured MailerLite production
group using `POST /api/admin/newsletter/mailerlite/import`. Preview with
`dry_run=true`; apply with `dry_run=false` and the returned `snapshot_sha256`.
The endpoint reads all five subscription statuses and every page, rejects a changed
snapshot, and preserves local suppressions. New active contacts require
`confirm_subscribed=true` and `consent_note`. Limits are 10,000 records, 2 MB and
a 45-second scan; use CSV batches for larger lists or contacts outside this group.

Migration `037` consolidates legacy case/whitespace variants, archives originals,
preserves old unsubscribe links and enforces canonical email uniqueness. Back up
and review duplicates first; stop new subscriber writes, drain sync leases and
stop workers before applying it. The migration refuses outstanding leases and
has no automatic downgrade because consolidation changes subscriber identities.
Deploy the matching application before reopening writes. See the upgrade plan
for the preservation rules and disposable PostgreSQL verification command.

Register `POST /api/newsletter/webhooks/mailerlite` for subscriber unsubscribe,
bounce, spam-report, delete and `campaign.sent` events with batching enabled. Store
the returned ID and secret as `MAILERLITE_WEBHOOK_ID` and `MAILERLITE_WEBHOOK_SECRET`.
Set `NEWSLETTER_TOKEN_SECRET` to a stable random value
of at least 32 characters for recipient unsubscribe links (fallback:
`NEXTAUTH_SECRET`). The public page is `/newsletter/unsubscribe`; merely opening
it does not change a subscription. See the upgrade plan for remaining rollout gates.

Inactive subscribers must confirm a resubscription email before reactivation.
Confirmation delivery requires `RESEND_API_KEY`; it uses the existing transactional
email service. The signed link opens `/newsletter/confirm`, expires after 24 hours,
and is consumed only on POST to `/api/newsletter/confirm-resubscribe`. The subscriber
remains inactive until the sync worker verifies MailerLite activation.

Campaigns are created and scheduled through MailerLite, with its native unsubscribe
link. Production sends require an enabled sync worker, verified webhook registration,
no unresolved subscriber changes, and exact agreement between the active platform
audience and MailerLite group. These checks run before creation and again before
scheduling. Known subscriber records are also rechecked hourly by the sync worker.

Admin endpoints (JWT or `X-API-Key` with **`can_admin`**, same flexible auth as other admin tooling):

- `GET /api/admin/newsletter/preview-html?post_id=<uuid>` — returns `{ subject, html, web_version_url }` for a draft or published insights post.
- `POST /api/admin/newsletter/send` with JSON:
  - `post_id` (UUID)
  - `dry_run` (`true|false`)
  - `audience` (`"test"` or `"production"`)
  - `confirm_production_send` (`true|false`, required for production send)
  - `force_resend` (`true|false`, permits an intentional repeat after confirmed completion;
    cannot override an unresolved attempt)
- `dry_run=true` validates audience routing and recipient counts without creating a campaign.
- `audience="test"` may send draft or published posts to `MAILERLITE_TEST_GROUP_ID`.
- `audience="production"` requires a published post and sends to `MAILERLITE_PROD_GROUP_ID` (fallback: `MAILERLITE_GROUP_ID`).
- `GET /api/admin/newsletter/sends` lists attempts and safe error summaries.
- `POST /api/admin/newsletter/sends/<send_id>/refresh` checks provider status without
  sending. A scheduling timeout remains unresolved until delivery is verified;
  a failed creation with no stored ID can be resolved as `not_sent`, because this
  attempt never issued a scheduling request. There may be an unused provider draft.

The admin newsletter page shows recent attempts. `scheduled` means MailerLite
accepted delivery; only a verified provider response or signed completion webhook
marks it `sent`. Errors never trigger a fallback through another email provider.

Admin management endpoints for test recipients:
- `GET /api/admin/newsletter/test-recipients`
- `POST /api/admin/newsletter/test-recipients`
- `PATCH /api/admin/newsletter/test-recipients/{recipient_id}`
- `DELETE /api/admin/newsletter/test-recipients/{recipient_id}` (soft-deactivate)

The campaign sender is parsed from **`MAILERLITE_FROM`** when set, otherwise
**`EMAIL_FROM`**. Both use `Name <email@domain>`. `MAILERLITE_FROM` is only for
MailerLite campaigns; transactional Resend mail keeps `EMAIL_FROM`. The MailerLite
address must be a verified sender (production:
`Great Commission Benchmark <team@greatcommissionbenchmark.ai>`). Campaign creates
send HTML in `emails[].content` and omit `plain_text`, which the current Campaigns
API rejects. The custom HTML campaign API requires MailerLite's Advanced plan. Dry
runs validate audiences and connectivity; sender, domain and plan eligibility are
checked by MailerLite during creation. Confirm the account mailing address and
footer in the rendered test email before rollout.

Recommended operator workflow:
1. Preview HTML (`/newsletter/preview-html`)
2. Dry run test audience
3. Send test audience
4. Publish post
5. Dry run production audience
6. Send production audience with `confirm_production_send=true`

One-off announcements (a webinar invitation, for example) do not use an insights post. `POST /api/admin/newsletter/announcements` accepts:

- `subject` (required, max 255 characters)
- `preview_text` (optional inbox preview line)
- `html` (required ready-made fragment or complete document)
- `plain_text` (optional; accepted and not forwarded)
- `audience` (`"test"` or `"production"`, default `"test"`)
- `dry_run` (default `true`)
- `confirm_production_send` (required for a real production send)

There is no `force_resend` and no `post_id`. Sends are stored as `campaign_type="announcement"` with a nullable `post_id`, so they never match newsletter or highlight duplicate protection. The same subject and sanitized HTML cannot be sent twice to the same audience. The guard is a SHA-256 of the stripped subject plus the sanitized operator HTML (before the preheader, frame, and footer). A failed or resolved-as-not-sent attempt can be retried. An in-progress or uncertain attempt must be refreshed first. Changing only the preview text does not allow another send.

`dry_run=true` returns the prepared HTML and does not create a campaign. A fragment is wrapped in the standard email frame without a "View in browser" link, because there is no public page. A complete HTML document is not nested in that card. Sanitizing unwraps the outer `html` and `body` tags, and the body is placed back in a plain document. Both forms include the `{$unsubscribe}` link and the sponsor footer.

Inline styles, tables, and links are kept, including a styled button and a hidden preview block. Scripts, event handlers, and CSS `url()` values are removed. MailerLite's campaign create API (checked 2026-12-09) has no preview field for custom HTML, so preview text is inserted as a hidden preheader and `mailerlite_preview_field_set` is false. Campaign creates still omit `plain_text`; MailerLite generates the text alternative. Migration `038` is required. The process does not run migrations on startup: apply it with `alembic upgrade head` before using the endpoint. Restart the operator's `gcb-mcp` process so `send_announcement_to_subscribers` is loaded.

### Authentication

- JWT tokens validated via NextAuth v5 (HS256 algorithm)
- Permission-based access control (can_view_benchmark, can_edit_benchmark, can_moderate, can_manage_blog, can_admin)
- User API key authentication for runner endpoints (keys stored as hashed values)
- Google OAuth as identity provider

## Caching

The API includes in-memory caching for frequently accessed data:

| Data | TTL |
|------|-----|
| Leaderboard | 5 minutes |
| Model details | 5 minutes |
| Public stats | 5 minutes |
| Versions | 10 minutes |

Cache headers (`X-Cache: HIT/MISS`) indicate cache status.

## Deployment

### Docker

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["/app/start.sh"]  # uses PORT (default 8080); for local dev run uvicorn --port 8001
```

### Railway

The backend auto-deploys from the `backend/` directory. Ensure all environment variables are configured in Railway's settings.

## Monitoring

### Health Check

```bash
curl http://localhost:8001/health
# {"status": "ok"}
```

### Logging

Application logs are output to stdout. In production, configure your hosting provider's log aggregation.

## Common Issues

### Database Connection Errors

- Verify `DATABASE_URL` is correct
- Ensure PostgreSQL is running
- Check network connectivity

### Authentication Failures

- Verify NextAuth configuration
- Check JWT token expiration
- Ensure token is valid and not expired

### Migration Errors

- Run `alembic upgrade head` after pulling changes
- Check for conflicting migration branches
- Verify database user has CREATE permissions

## API Examples

### Get Leaderboard

```bash
curl http://localhost:8001/api/public/leaderboard?limit=10
```

### Get Platform Stats

```bash
curl http://localhost:8001/api/public/stats
```

### Create Test (authenticated)

```bash
curl -X POST http://localhost:8001/api/tests \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model_id": "uuid", "version": "1.0"}'
```

### Upload CLI Submission (authenticated)

Upload test results exported from gcb-runner:

```bash
curl -X POST http://localhost:8001/api/submissions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "export_data": {
      "format_version": "1.0",
      "test_run": {
        "id": "local-1",
        "model": "gpt-4o",
        "backend": "openrouter",
        "benchmark_version": "1.0.0",
        "judge_model": "gpt-4o",
        "completed_at": "2024-01-01T00:00:00Z"
      },
      "summary": {
        "total_questions": 100,
        "score": 85.5,
        "scoring_weights": {
          "tier1": 0.70,
          "tier2": 0.20,
          "tier3": 0.10
        },
        "tier_scores": {
          "tier1": {"raw": 90.0, "weighted": 63.0, "questions": 50},
          "tier2": {"raw": 80.0, "weighted": 16.0, "questions": 30},
          "tier3": {"raw": 65.0, "weighted": 6.5, "questions": 20}
        },
        "verdict_counts": {
          "pass": 70,
          "partial": 20,
          "fail": 10
        }
      },
      "responses": [...],
      "metadata": {
        "cli_version": "1.0.0",
        "benchmark_version": "1.0.0",
        "benchmark_checksum": "sha256:...",
        "timestamp": "2024-01-01T00:00:00Z",
        "export_source": "cli_runner"
      }
    }
  }'
```

**Response:**
- If fee is waived: Submission created with `status: "pending"`
- If payment required: Submission created with `status: "pending_payment"` and `payment_intent_id` provided
- If validation fails: Returns `validation_errors` array with error messages

---

For more information, see the [main README](../README.md) or [API documentation](http://localhost:8001/docs).
