"""One-off announcement campaigns.

These use campaign_type ``announcement`` and a content hash. They never reserve
or match newsletter and highlight sends, which stay keyed by insights post.
"""

from email.utils import parseaddr
from urllib.parse import quote

import httpx
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.db.models.newsletter_campaign_send import NewsletterCampaignSend
from app.services.action_log import ActionLogService
from app.services.announcement_email import (
    MAILERLITE_CAMPAIGN_PREVIEW_FIELD,
    prepare_announcement_html,
)
from app.services.newsletter import NewsletterService
from app.services.newsletter_campaigns import (
    CampaignError,
    record_step,
    verify_readiness,
)
from app.services.newsletter_sync import MailerLiteClient, MailerLiteError

_TERMINAL_CLEAR = {"failed", "cancelled", "not_sent"}
_DUPLICATE_MESSAGE = "An announcement with this subject and HTML was already sent to this audience."
_UNRESOLVED_MESSAGE = (
    "A send is in progress or its outcome is unresolved. "
    "Refresh that send before trying again."
)


def _sender():
    sender_name, sender_email = parseaddr((settings.MAILERLITE_FROM or "").strip() or settings.EMAIL_FROM)
    if not sender_email or "@" not in sender_email:
        raise CampaignError(400, "Configure a valid MAILERLITE_FROM or EMAIL_FROM verified sender in MailerLite.")
    return sender_name, sender_email


def reserve_announcement(db, request, actor_id, prepared):
    # Lock matching rows so two replicas cannot both pass the duplicate check.
    # The partial unique index is the backstop when no row exists yet to lock.
    rows = (
        db.query(NewsletterCampaignSend)
        .filter(
            NewsletterCampaignSend.campaign_type == "announcement",
            NewsletterCampaignSend.audience == request.audience,
            NewsletterCampaignSend.content_hash == prepared.content_hash,
        )
        .with_for_update()
        .all()
    )
    unresolved = [row for row in rows if row.status not in {"sent", *_TERMINAL_CLEAR}]
    if unresolved:
        raise CampaignError(409, _UNRESOLVED_MESSAGE, str(unresolved[-1].id))
    sent_rows = [row for row in rows if row.status == "sent"]
    already_sent = bool(sent_rows)
    if already_sent and not request.dry_run:
        raise CampaignError(409, _DUPLICATE_MESSAGE, str(sent_rows[-1].id))
    if request.audience == "production" and not request.dry_run and not request.confirm_production_send:
        raise CampaignError(400, "Production send requires confirm_production_send=true.")

    send = None
    if not request.dry_run:
        send = NewsletterCampaignSend(
            post_id=None,
            audience=request.audience,
            campaign_type="announcement",
            content_hash=prepared.content_hash,
            subject=prepared.subject,
            provider="mailerlite",
            status="preparing",
            sent_by_user_id=actor_id,
        )
        db.add(send)
        try:
            db.flush()
        except IntegrityError as exc:
            db.rollback()
            raise CampaignError(409, _DUPLICATE_MESSAGE) from exc
    send_id = send.id if send else None
    db.commit()
    return send_id, already_sent


def _result(request, prepared, audience, group, *, already_sent, dry_run, send_id=None, campaign_id=None):
    if dry_run and already_sent:
        message = (
            _DUPLICATE_MESSAGE
            + " No campaign was created. A real send of this subject and HTML would be refused."
        )
    elif dry_run:
        message = (
            "Audience and connection checks passed. No campaign was created. "
            "Preview text is included in the HTML when provided; "
            "MailerLite's campaign API has no preview field for custom HTML."
        )
    else:
        message = (
            "MailerLite accepted the announcement for delivery. "
            "Preview text is in the HTML preheader when provided, because the campaign API "
            "has no preview field for custom HTML. Check send status for completion."
        )
    if request.plain_text:
        message += " The plain-text fallback was not forwarded; MailerLite generates its own and rejects a plain_text field."
    preview_set = bool(MAILERLITE_CAMPAIGN_PREVIEW_FIELD and prepared.preview_text)
    return dict(
        dry_run=dry_run,
        audience=request.audience,
        campaign_type="announcement",
        subject=prepared.subject,
        content_hash=prepared.content_hash,
        recipient_count=len(audience),
        recipient_count_source="verified_mailerlite_group",
        target_group_id=group,
        already_sent=already_sent,
        campaign_id=campaign_id,
        send_log_id=send_id,
        wrapped_in_frame=prepared.wrapped_in_frame,
        preview_text_delivery=prepared.preview_text_delivery,
        mailerlite_preview_field_set=preview_set,
        plain_text_forwarded=False,
        html=prepared.html if dry_run else None,
        message=message,
    )


async def send_announcement(db, request, actor_id, api=None):
    if api is None:
        async with httpx.AsyncClient() as http:
            return await send_announcement(db, request, actor_id, MailerLiteClient(http))
    try:
        prepared = prepare_announcement_html(
            subject=request.subject,
            preview_text=request.preview_text,
            html=request.html,
        )
    except ValueError as exc:
        raise CampaignError(400, str(exc)) from exc

    group = NewsletterService.audience_group_id(request.audience)
    if not NewsletterService.is_configured() or not group:
        raise CampaignError(400, "Configure the MailerLite API key and audience group before sending.")
    if NewsletterService.production_group_id() == NewsletterService.test_group_id():
        raise CampaignError(400, "Production and test audience groups must be different.")
    sender_name, sender_email = _sender()
    send_id, already_sent = reserve_announcement(db, request, actor_id, prepared)
    step = "preparing"
    try:
        audience = await verify_readiness(db, api, request.audience, group)
        if request.dry_run:
            return _result(request, prepared, audience, group, already_sent=already_sent, dry_run=True)
        step = "creating"
        record_step(db, send_id, step, target_group_id=group, recipient_count=len(audience))
        email = {
            "subject": prepared.subject[:255],
            "from": sender_email,
            "from_name": sender_name or "Great Commission Benchmark",
            "content": prepared.html,
        }
        if MAILERLITE_CAMPAIGN_PREVIEW_FIELD and prepared.preview_text:
            email[MAILERLITE_CAMPAIGN_PREVIEW_FIELD] = prepared.preview_text[:255]
        created = await api.request(
            "POST",
            "/campaigns",
            json={
                "name": f"Great Commission Benchmark announcement {send_id}",
                "type": "regular",
                "groups": [group],
                "emails": [email],
            },
        )
        if not isinstance(created, dict) or not created.get("id"):
            raise MailerLiteError("MailerLite did not return a campaign ID")
        campaign_id = str(created["id"])
        step = "created"
        record_step(db, send_id, step, campaign_id=campaign_id)
        if await verify_readiness(db, api, request.audience, group) != audience:
            raise CampaignError(409, "Audience changed after creating the draft; no send was scheduled.")
        step = "scheduling"
        record_step(db, send_id, step)
        await api.request(
            "POST",
            f"/campaigns/{quote(campaign_id, safe='')}/schedule",
            json={"delivery": "instant"},
            allow_empty=True,
        )
        record_step(db, send_id, "scheduled", error_message=None)
        ActionLogService.log_action(
            db,
            "newsletter.announcement_send",
            "user",
            actor_user_id=actor_id,
            entity_type="newsletter_announcement",
            entity_id=str(send_id),
            metadata={
                "campaign_id": campaign_id,
                "provider": "mailerlite",
                "audience": request.audience,
                "campaign_type": "announcement",
                "recipient_count": len(audience),
                "send_log_id": str(send_id),
                "content_hash": prepared.content_hash,
                "subject": prepared.subject,
            },
        )
        return _result(
            request,
            prepared,
            audience,
            group,
            already_sent=already_sent,
            dry_run=False,
            send_id=send_id,
            campaign_id=campaign_id,
        )
    except CampaignError as exc:
        record_step(db, send_id, "failed", error_message=str(exc)[:255])
        exc.send_log_id = str(send_id) if send_id else None
        raise
    except MailerLiteError as exc:
        ambiguous = step in {"creating", "scheduling"} and (exc.status_code is None or exc.status_code >= 500)
        record_step(db, send_id, "uncertain" if ambiguous else "failed", error_message=str(exc)[:255])
        raise CampaignError(
            502,
            str(exc) + (". Outcome is uncertain; refresh the send before retrying." if ambiguous else ". No fallback email was sent."),
            str(send_id) if send_id else None,
        ) from exc
