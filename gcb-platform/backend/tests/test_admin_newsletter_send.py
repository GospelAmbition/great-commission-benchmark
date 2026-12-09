"""Tests for admin newsletter send modes and test-recipient management."""
from uuid import uuid4
from datetime import datetime, timezone
from unittest.mock import AsyncMock
import pytest
from app.services.newsletter_sync import MailerLiteClient, MailerLiteError

from app.db.models.blog_post import BlogPost
from app.db.models.newsletter_campaign_send import NewsletterCampaignSend
from app.db.models.newsletter_subscriber import NewsletterSubscriber
from app.db.models.newsletter_test_recipient import NewsletterTestRecipient
from app.core.config import settings
from app.services.email import EmailService
from app.services.newsletter import NewsletterService


def _set_admin_overrides(app, admin_user, get_current_user, require_admin, require_admin_flexible):
    async def override_auth():
        return admin_user

    app.dependency_overrides[get_current_user] = override_auth
    app.dependency_overrides[require_admin] = override_auth
    app.dependency_overrides[require_admin_flexible] = override_auth


def _create_post(db_session, admin_user, status: str = "draft") -> BlogPost:
    post = BlogPost(
        title=f"Newsletter {status}",
        slug=f"newsletter-{status}-{uuid4()}",
        content="hello world",
        status=status,
        author_id=admin_user.id,
    )
    db_session.add(post)
    db_session.commit()
    db_session.refresh(post)
    return post


class TestAdminNewsletterSend:
    def test_test_recipient_crud(self, client, db_session, admin_user, monkeypatch):
        from main import app
        from app.core.auth import get_current_user, require_admin
        from app.api.v1.endpoints.admin import require_admin_flexible

        _set_admin_overrides(app, admin_user, get_current_user, require_admin, require_admin_flexible)
        monkeypatch.setattr(NewsletterService, "is_configured", staticmethod(lambda: False))

        created = client.post(
            "/api/admin/newsletter/test-recipients",
            json={"email": "qa@example.com", "name": "QA User", "notes": "internal"},
        )
        assert created.status_code == 200
        created_data = created.json()
        assert created_data["email"] == "qa@example.com"
        recipient_id = created_data["id"]

        listed = client.get("/api/admin/newsletter/test-recipients?status=active")
        assert listed.status_code == 200
        assert listed.json()["total"] == 1

        updated = client.patch(
            f"/api/admin/newsletter/test-recipients/{recipient_id}",
            json={"notes": "updated", "is_active": False},
        )
        assert updated.status_code == 200
        assert updated.json()["is_active"] is False

        deleted = client.delete(f"/api/admin/newsletter/test-recipients/{recipient_id}")
        assert deleted.status_code == 200

        app.dependency_overrides.clear()


class FakeMailerLite:
    def __init__(self):
        self.emails = {"member@example.com"}
        self.calls = []
        self.campaigns = 0
        self.fail_step = None
        self.status_code = None
        self.provider_status = "sent"
        self.on_create = None
        self.on_schedule = None
        self.webhook_ok = True

    async def request(self, method, path, **kwargs):
        self.calls.append((method, path, kwargs))
        if path.startswith("/webhooks/"):
            return {"enabled": self.webhook_ok, "batchable": True, "url": settings.BACKEND_PUBLIC_URL.rstrip("/") + "/api/newsletter/webhooks/mailerlite",
                    "secret": settings.MAILERLITE_WEBHOOK_SECRET,
                    "events": ["subscriber.unsubscribed", "subscriber.bounced", "subscriber.spam_reported", "subscriber.deleted", "campaign.sent"]}
        if path.startswith("/groups/"):
            return {"data": [{"email": email, "status": "active"} for email in self.emails], "meta": {"next_cursor": None}}
        if path == "/campaigns":
            if self.fail_step == "create":
                raise MailerLiteError("Simulated create failure", status_code=self.status_code)
            self.campaigns += 1
            if self.on_create:
                self.on_create()
            return {"id": str(self.campaigns)}
        if path.endswith("/schedule"):
            if self.on_schedule:
                await self.on_schedule()
            if self.fail_step == "schedule":
                raise MailerLiteError("Simulated schedule failure", status_code=self.status_code)
            return {"id": path.split("/")[2]}
        if path.startswith("/campaigns/") and method == "GET":
            return {"id": path.split("/")[2], "status": self.provider_status}
        raise AssertionError(f"Unexpected provider call: {method} {path}")


@pytest.fixture
def campaign_setup(client, db_session, admin_user, monkeypatch):
    from main import app
    from app.core.auth import get_current_user, require_admin
    from app.api.v1.endpoints.admin import require_admin_flexible
    _set_admin_overrides(app, admin_user, get_current_user, require_admin, require_admin_flexible)
    for name, value in {"MAILERLITE_API_KEY": "test", "MAILERLITE_PROD_GROUP_ID": "prod", "MAILERLITE_TEST_GROUP_ID": "qa",
                        "MAILERLITE_WEBHOOK_SECRET": "webhook-test", "MAILERLITE_WEBHOOK_ID": "hook", "NEWSLETTER_SYNC_ENABLED": True}.items():
        monkeypatch.setattr(settings, name, value)
    api = FakeMailerLite()
    monkeypatch.setattr(MailerLiteClient, "request", api.request)
    resend = AsyncMock(side_effect=AssertionError("Campaigns must never fall back to Resend"))
    monkeypatch.setattr(EmailService, "send_email", resend)
    post = _create_post(db_session, admin_user, status="published")
    db_session.add(NewsletterSubscriber(email="member@example.com", is_active=True, sync_status="synced",
                                       mailerlite_status="active", mailerlite_group_id="prod", mailerlite_synced_at=datetime.now(timezone.utc)))
    db_session.commit()
    payload = {"post_id": str(post.id), "audience": "production", "dry_run": False, "confirm_production_send": True}
    yield client, api, post, payload
    assert resend.await_count == 0


def test_dry_run_checks_live_group_without_creating_campaign(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    response = client.post("/api/admin/newsletter/send", json={**payload, "dry_run": True})
    assert response.status_code == 200
    assert response.json()["recipient_count"] == 1
    assert response.json()["target_group_id"] == "prod"
    assert response.json()["recipient_count_source"] == "verified_mailerlite_group"
    assert all(method == "GET" for method, _, _ in api.calls)
    assert db_session.query(NewsletterCampaignSend).count() == 0


def test_test_audience_allows_draft_and_routes_only_to_test_group(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    post.status = "draft"
    db_session.add(NewsletterTestRecipient(email="qa@example.com", is_active=True))
    db_session.commit()
    api.emails = {"qa@example.com"}
    response = client.post("/api/admin/newsletter/send", json={**payload, "audience": "test"})
    assert response.status_code == 200
    created = next(kwargs["json"] for method, path, kwargs in api.calls if method == "POST" and path == "/campaigns")
    assert created["groups"] == ["qa"]
    email = created["emails"][0]
    assert "plain_text" not in email
    assert '{$unsubscribe}' in email["content"]
    assert "Designed and created by Gospel Ambition" in email["content"]
    assert "<" in email["content"]


@pytest.mark.parametrize("mailerlite_from,expected_email,expected_name", [
    ("", "noreply@e.greatcommissionbenchmark.ai", "Transactional"),
    ("   ", "noreply@e.greatcommissionbenchmark.ai", "Transactional"),
    ("Great Commission Benchmark <team@greatcommissionbenchmark.ai>", "team@greatcommissionbenchmark.ai", "Great Commission Benchmark"),
])
def test_campaign_sender_uses_mailerlite_from_or_email_from(campaign_setup, monkeypatch, mailerlite_from, expected_email, expected_name):
    client, api, post, payload = campaign_setup
    monkeypatch.setattr(settings, "EMAIL_FROM", "Transactional <noreply@e.greatcommissionbenchmark.ai>")
    monkeypatch.setattr(settings, "MAILERLITE_FROM", mailerlite_from)
    response = client.post("/api/admin/newsletter/send", json=payload)
    assert response.status_code == 200
    created = next(kwargs["json"] for method, path, kwargs in api.calls if method == "POST" and path == "/campaigns")
    email = created["emails"][0]
    assert "plain_text" not in email
    assert email["from"] == expected_email
    assert email["from_name"] == expected_name
    assert email["content"]


@pytest.mark.asyncio
async def test_transactional_email_ignores_mailerlite_from(monkeypatch):
    sent = {}
    monkeypatch.setattr(settings, "RESEND_API_KEY", "test-key")
    monkeypatch.setattr(settings, "EMAIL_FROM", "Transactional <noreply@e.greatcommissionbenchmark.ai>")
    monkeypatch.setattr(settings, "MAILERLITE_FROM", "Great Commission Benchmark <team@greatcommissionbenchmark.ai>")

    def capture(payload):
        sent.update(payload)
        return {"id": "email"}

    monkeypatch.setattr("app.services.email.resend.Emails.send", capture)
    assert await EmailService.send_email("person@example.com", "Subject", "<p>Hello</p>") is True
    assert sent["from"] == "Transactional <noreply@e.greatcommissionbenchmark.ai>"


@pytest.mark.parametrize("change,expected", [("draft", "published"), ("unconfirmed", "confirm_production_send")])
def test_production_guards(campaign_setup, db_session, change, expected):
    client, api, post, payload = campaign_setup
    if change == "draft":
        post.status = "draft"
        db_session.commit()
    else:
        payload["confirm_production_send"] = False
    response = client.post("/api/admin/newsletter/send", json=payload)
    assert response.status_code == 400
    assert expected in response.json()["detail"]
    assert api.calls == []


@pytest.mark.parametrize("emails", [set(), {"member@example.com", "unexpected@example.com"}])
def test_audience_mismatch_blocks_sending(campaign_setup, emails):
    client, api, post, payload = campaign_setup
    api.emails = emails
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 409
    assert all(method == "GET" for method, _, _ in api.calls)


def test_pending_unsubscribe_blocks_production(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    db_session.add(NewsletterSubscriber(email="optout@example.com", is_active=False, sync_status="pending"))
    db_session.commit()
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 409
    assert api.campaigns == 0


def test_webhook_configuration_must_match(campaign_setup):
    client, api, post, payload = campaign_setup
    api.webhook_ok = False
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 409
    assert api.campaigns == 0


def test_scheduled_is_not_sent_and_force_cannot_override_unresolved(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    response = client.post("/api/admin/newsletter/send", json=payload)
    assert response.status_code == 200
    send_id = response.json()["send_log_id"]
    assert db_session.query(NewsletterCampaignSend).one().status == "scheduled"
    assert client.post("/api/admin/newsletter/send", json={**payload, "force_resend": True}).status_code == 409
    refreshed = client.post(f"/api/admin/newsletter/sends/{send_id}/refresh")
    assert refreshed.json()["status"] == "sent"
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 409
    assert client.post("/api/admin/newsletter/send", json={**payload, "force_resend": True}).status_code == 200
    assert api.campaigns == 2


def test_duplicate_guard_separates_campaign_types(campaign_setup):
    client, api, post, payload = campaign_setup
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 200
    assert client.post("/api/admin/newsletter/send", json={**payload, "campaign_type": "highlight"}).status_code == 200
    assert api.campaigns == 2


@pytest.mark.parametrize("step", ["create", "schedule"])
def test_unknown_provider_outcome_blocks_automatic_retry(campaign_setup, db_session, step):
    client, api, post, payload = campaign_setup
    api.fail_step = step
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 502
    log = db_session.query(NewsletterCampaignSend).one()
    assert log.status == "uncertain"
    assert client.post("/api/admin/newsletter/send", json={**payload, "force_resend": True}).status_code == 409


def test_explicit_provider_rejection_is_recorded_without_fallback(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    api.fail_step, api.status_code = "create", 422
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 502
    assert db_session.query(NewsletterCampaignSend).one().status == "failed"


def test_audience_change_after_draft_creation_prevents_schedule(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    def change():
        sub = db_session.query(NewsletterSubscriber).one()
        sub.is_active = False
        sub.sync_status = "pending"
        db_session.commit()
    api.on_create = change
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 409
    assert not any(path.endswith("/schedule") for _, path, _ in api.calls)


def test_nested_concurrent_send_is_blocked_by_reservation(campaign_setup):
    client, api, post, payload = campaign_setup
    def second_request():
        assert client.post("/api/admin/newsletter/send", json=payload).status_code == 409
    api.on_create = second_request
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 200
    assert api.campaigns == 1


def test_campaign_sent_webhook_records_completion_without_regressing(campaign_setup, db_session):
    from app.services.newsletter_webhook import apply_webhook
    client, api, post, payload = campaign_setup
    async def sent_webhook():
        apply_webhook(db_session, {"event": "campaign.sent", "id": str(api.campaigns)})
    api.on_schedule = sent_webhook
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 200
    db_session.expire_all()
    assert db_session.query(NewsletterCampaignSend).one().status == "sent"


def test_failed_creation_can_be_resolved_without_scheduling(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    api.fail_step = "create"
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 502
    log = db_session.query(NewsletterCampaignSend).one()
    api.calls.clear()
    response = client.post(f"/api/admin/newsletter/sends/{log.id}/refresh")
    assert response.json()["status"] == "not_sent"
    assert api.calls == []
    api.fail_step = None
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 200


@pytest.mark.asyncio
async def test_status_refresh_cannot_regress_a_concurrent_webhook(campaign_setup, db_session):
    from app.services.newsletter_campaigns import refresh_send
    from app.services.newsletter_webhook import apply_webhook
    client, api, post, payload = campaign_setup
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 200
    log = db_session.query(NewsletterCampaignSend).one()
    class DelayedStatus:
        async def request(self, *args, **kwargs):
            apply_webhook(db_session, {"event": "campaign.sent", "id": log.campaign_id})
            return {"id": log.campaign_id, "status": "ready"}
    assert (await refresh_send(db_session, log, DelayedStatus()))["status"] == "sent"


def test_send_history_exposes_campaign_and_safe_diagnostics(campaign_setup):
    client, api, post, payload = campaign_setup
    api.fail_step, api.status_code = "create", 422
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 502
    history = client.get("/api/admin/newsletter/sends").json()["items"]
    assert history[0]["post_title"] == post.title
    assert history[0]["status"] == "failed"
    assert history[0]["target_group_id"] == "prod"
    assert history[0]["error_message"] == "Simulated create failure"


@pytest.mark.asyncio
async def test_group_verification_reads_all_pages_and_rejects_looping_cursor():
    from app.services.newsletter_campaigns import group_audience
    pages = [
        {"data": [{"email": "one@example.com", "status": "active"}], "meta": {"next_cursor": "next"}},
        {"data": [{"email": "two@example.com", "status": "active"}], "meta": {"next_cursor": None}},
    ]
    api = AsyncMock()
    api.request.side_effect = pages
    assert await group_audience(api, "prod") == {"one@example.com", "two@example.com"}
    assert api.request.call_args.kwargs["params"]["cursor"] == "next"
    api.request.side_effect = [pages[0], pages[0]]
    with pytest.raises(MailerLiteError, match="cursor"):
        await group_audience(api, "prod")


@pytest.mark.asyncio
@pytest.mark.parametrize("meta", [None, {}, {"next_cursor": ""}, {"next_cursor": False}, {"next_cursor": 3}])
async def test_audience_verification_rejects_incomplete_pagination(meta):
    from app.services.newsletter_campaigns import group_audience
    api = AsyncMock()
    api.request.return_value = {"data": [{"email": "member@example.com", "status": "active"}], "meta": meta}
    with pytest.raises(MailerLiteError):
        await group_audience(api, "test-group")


BUTTON_HTML = """
<p>Join us.</p>
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">Thursday at noon</div>
<table role="presentation" cellspacing="0" cellpadding="0" border="0">
  <tr>
    <td style="border-radius:6px;background-color:#1d4ed8;">
      <a href="https://greatcommissionbenchmark.ai/webinar" style="display:inline-block;padding:12px 24px;color:#ffffff;text-decoration:none;font-weight:bold;">Join the webinar</a>
    </td>
  </tr>
</table>
"""


def _announcement(**overrides):
    payload = {
        "subject": "Webinar invitation from Great Commission Benchmark",
        "preview_text": "Join us Thursday",
        "html": BUTTON_HTML,
        "audience": "production",
        "dry_run": False,
        "confirm_production_send": True,
    }
    payload.update(overrides)
    return payload


def _campaign_email(api):
    created = [kwargs["json"] for method, path, kwargs in api.calls if method == "POST" and path == "/campaigns"]
    assert created
    return created[-1]


def test_announcement_dry_run_is_the_default_and_creates_nothing(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    body = _announcement()
    del body["dry_run"]
    response = client.post("/api/admin/newsletter/announcements", json=body)
    assert response.status_code == 200
    data = response.json()
    assert data["dry_run"] is True
    assert data["campaign_type"] == "announcement"
    assert data["already_sent"] is False
    assert "inline-block" in data["html"]
    assert "{$unsubscribe}" in data["html"]
    assert "Join us Thursday" in data["html"]
    assert db_session.query(NewsletterCampaignSend).count() == 0
    assert api.campaigns == 0
    assert all(method == "GET" for method, _, _ in api.calls)


def test_announcement_sends_styled_html_without_provider_preview_or_plain_text(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    response = client.post(
        "/api/admin/newsletter/announcements",
        json=_announcement(plain_text="Join us Thursday in your browser."),
    )
    assert response.status_code == 200
    created = _campaign_email(api)
    email = created["emails"][0]
    assert email["subject"] == "Webinar invitation from Great Commission Benchmark"
    assert "preview_text" not in email
    assert "preheader" not in email
    assert "plain_text" not in email
    assert "inline-block" in email["content"]
    assert "#1d4ed8" in email["content"]
    assert "Join the webinar" in email["content"]
    assert "display:none" in email["content"]
    assert "Join us Thursday" in email["content"]
    assert "{$unsubscribe}" in email["content"]
    assert "Designed and created by Gospel Ambition" in email["content"]
    assert "View in browser" not in email["content"]
    assert created["groups"] == ["prod"]
    assert created["name"].startswith("Great Commission Benchmark announcement ")
    assert "GCB" not in created["name"]
    log = db_session.query(NewsletterCampaignSend).one()
    assert log.campaign_type == "announcement"
    assert log.post_id is None
    assert log.subject == email["subject"]
    assert log.content_hash
    assert log.status == "scheduled"
    assert response.json()["plain_text_forwarded"] is False
    assert response.json()["mailerlite_preview_field_set"] is False
    history = client.get("/api/admin/newsletter/sends").json()["items"]
    assert history[0]["post_id"] is None
    assert history[0]["post_title"] == email["subject"]
    assert history[0]["campaign_type"] == "announcement"
    assert history[0]["content_hash"] == log.content_hash


def test_announcement_full_document_is_not_nested_in_the_newsletter_frame(campaign_setup):
    client, api, post, payload = campaign_setup
    document = "<!DOCTYPE html><html><body><p>Standalone webinar note.</p></body></html>"
    response = client.post("/api/admin/newsletter/announcements", json=_announcement(html=document))
    assert response.status_code == 200
    content = _campaign_email(api)["emails"][0]["content"]
    assert response.json()["wrapped_in_frame"] is False
    assert content.lower().count("<html") == 1
    assert "Having trouble reading this email" not in content
    assert "Standalone webinar note." in content
    assert "{$unsubscribe}" in content


def test_announcement_production_requires_confirmation(campaign_setup):
    client, api, post, payload = campaign_setup
    response = client.post(
        "/api/admin/newsletter/announcements",
        json=_announcement(confirm_production_send=False),
    )
    assert response.status_code == 400
    assert "confirm_production_send" in response.json()["detail"]
    assert api.calls == []


def test_announcement_duplicate_subject_and_html_is_refused_without_force_resend(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    body = _announcement()
    assert client.post("/api/admin/newsletter/announcements", json=body).status_code == 200
    send_id = db_session.query(NewsletterCampaignSend).one().id
    blocked = client.post("/api/admin/newsletter/announcements", json=body)
    assert blocked.status_code == 409
    assert "already sent" in blocked.json()["detail"].lower() or "unresolved" in blocked.json()["detail"].lower()
    assert client.post("/api/admin/newsletter/announcements", json={**body, "force_resend": True}).status_code == 409
    preview_only = client.post("/api/admin/newsletter/announcements", json={**body, "preview_text": "Different preview"})
    assert preview_only.status_code == 409
    client.post(f"/api/admin/newsletter/sends/{send_id}/refresh")
    assert db_session.query(NewsletterCampaignSend).one().status == "sent"
    refused = client.post("/api/admin/newsletter/announcements", json=body)
    assert refused.status_code == 409
    assert "already sent" in refused.json()["detail"].lower()
    dry = client.post("/api/admin/newsletter/announcements", json={**body, "dry_run": True})
    assert dry.status_code == 200
    assert dry.json()["already_sent"] is True
    assert "refused" in dry.json()["message"]
    assert api.campaigns == 1
    changed = client.post("/api/admin/newsletter/announcements", json={**body, "subject": "A different webinar subject"})
    assert changed.status_code == 200
    assert api.campaigns == 2


def test_announcement_duplicate_is_per_audience_and_ignores_newsletter_sends(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    assert client.post("/api/admin/newsletter/send", json=payload).status_code == 200
    assert client.post("/api/admin/newsletter/send", json={**payload, "campaign_type": "highlight"}).status_code == 200
    assert client.post("/api/admin/newsletter/announcements", json=_announcement()).status_code == 200
    db_session.add(NewsletterTestRecipient(email="qa@example.com", is_active=True))
    db_session.commit()
    api.emails = {"qa@example.com"}
    test_send = client.post("/api/admin/newsletter/announcements", json=_announcement(audience="test"))
    assert test_send.status_code == 200
    assert _campaign_email(api)["groups"] == ["qa"]
    types = {row.campaign_type for row in db_session.query(NewsletterCampaignSend).all()}
    assert types == {"newsletter", "highlight", "announcement"}
    assert api.campaigns == 4


def test_failed_announcement_can_be_retried_and_uncertain_cannot(campaign_setup, db_session):
    client, api, post, payload = campaign_setup
    body = _announcement()
    api.fail_step, api.status_code = "create", 422
    assert client.post("/api/admin/newsletter/announcements", json=body).status_code == 502
    assert db_session.query(NewsletterCampaignSend).one().status == "failed"
    api.fail_step = None
    assert client.post("/api/admin/newsletter/announcements", json=body).status_code == 200
    api.fail_step, api.status_code = "schedule", None
    other = _announcement(subject="Second announcement from Great Commission Benchmark")
    assert client.post("/api/admin/newsletter/announcements", json=other).status_code == 502
    uncertain = db_session.query(NewsletterCampaignSend).filter_by(subject=other["subject"]).one()
    assert uncertain.status == "uncertain"
    assert client.post("/api/admin/newsletter/announcements", json=other).status_code == 409


def test_post_send_rejects_announcement_campaign_type(campaign_setup):
    client, api, post, payload = campaign_setup
    response = client.post("/api/admin/newsletter/send", json={**payload, "campaign_type": "announcement"})
    assert response.status_code == 422
    assert api.campaigns == 0


@pytest.mark.asyncio
async def test_audience_verification_collects_all_pages():
    from app.services.newsletter_campaigns import group_audience
    api = AsyncMock()
    api.request.side_effect = [
        {"data": [{"email": "member@example.com", "status": "active"}], "meta": {"next_cursor": "page2"}},
        {"data": [{"email": "extra@example.com", "status": "active"}], "meta": {"next_cursor": None}},
    ]
    assert await group_audience(api, "test-group") == {"member@example.com", "extra@example.com"}
    assert api.request.call_args.kwargs["params"]["cursor"] == "page2"
