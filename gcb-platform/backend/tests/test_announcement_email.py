"""Announcement HTML keeps email styles and still carries the compliance footer."""
import pytest

from app.services.announcement_email import (
    MAILERLITE_CAMPAIGN_PREVIEW_FIELD,
    announcement_content_hash,
    prepare_announcement_html,
    sanitize_announcement_html,
)

BUTTON = """
<p>Join us.</p>
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">Thursday at noon</div>
<table role="presentation" cellspacing="0" cellpadding="0" border="0">
  <tr>
    <td style="border-radius:6px;background-color:#1d4ed8;">
      <a href="https://greatcommissionbenchmark.ai/webinar" style="display:inline-block;padding:12px 24px;color:#ffffff;text-decoration:none;font-weight:bold;">Join the webinar</a>
    </td>
  </tr>
</table>
<script>alert(1)</script>
<a href="javascript:alert(1)" onclick="alert(1)">bad</a>
<div onclick="steal()" style="color:#111111;background:url(https://evil.example/x);">Kept</div>
"""


def test_mailerlite_campaign_api_has_no_preview_field():
    assert MAILERLITE_CAMPAIGN_PREVIEW_FIELD is None


def test_sanitizer_keeps_button_table_and_hidden_preview():
    cleaned = sanitize_announcement_html(BUTTON)
    assert "Join the webinar" in cleaned
    assert "https://greatcommissionbenchmark.ai/webinar" in cleaned
    assert "inline-block" in cleaned
    assert "#1d4ed8" in cleaned
    assert "border-radius:6px" in cleaned
    assert "Thursday at noon" in cleaned
    assert "display:none" in cleaned
    assert "mso-hide:all" in cleaned
    assert "<table" in cleaned
    assert "<div" in cleaned
    assert "javascript:" not in cleaned
    assert "onclick" not in cleaned
    assert "<script" not in cleaned
    assert "url(" not in cleaned
    assert "#111111" in cleaned
    assert "Kept" in cleaned


def test_fragment_is_framed_without_a_browser_link():
    prepared = prepare_announcement_html(
        subject="Webinar invitation from Great Commission Benchmark",
        preview_text="Join us Thursday",
        html="<p>Hello</p>",
    )
    assert prepared.wrapped_in_frame is True
    assert "Having trouble reading this email" not in prepared.html
    assert "View in browser" not in prepared.html
    assert "{$unsubscribe}" in prepared.html
    assert "Designed and created by Gospel Ambition" in prepared.html
    assert "display:none" in prepared.html
    assert "Join us Thursday" in prepared.html
    assert prepared.preview_text_delivery == "html_preheader"


def test_full_document_stays_standalone_and_gains_a_footer():
    document = "<!DOCTYPE html><html><body><p>Hello from the webinar page.</p></body></html>"
    prepared = prepare_announcement_html(
        subject="Webinar invitation from Great Commission Benchmark",
        preview_text="See you there",
        html=document,
    )
    assert prepared.wrapped_in_frame is False
    assert "Having trouble reading this email" not in prepared.html
    assert "Hello from the webinar page." in prepared.html
    assert "{$unsubscribe}" in prepared.html
    assert "Designed and created by Gospel Ambition" in prepared.html
    assert "See you there" in prepared.html
    assert prepared.html.lower().count("<html") == 1


def test_existing_hidden_preview_is_not_duplicated():
    html = '<div style="display:none;max-height:0;overflow:hidden;">Already hidden</div><p>Body</p>'
    prepared = prepare_announcement_html(
        subject="Subject line",
        preview_text="Already hidden",
        html=html,
    )
    assert prepared.preview_text_delivery == "operator_html"
    assert prepared.html.count("Already hidden") == 1


def test_content_hash_ignores_preview_text_and_matches_sanitized_html():
    first = prepare_announcement_html(subject="Same subject", preview_text="One", html="<p>Hello</p>")
    second = prepare_announcement_html(subject="Same subject", preview_text="Two", html="<p>Hello</p>")
    assert first.content_hash == second.content_hash
    assert first.content_hash == announcement_content_hash("Same subject", sanitize_announcement_html("<p>Hello</p>"))
    changed = prepare_announcement_html(subject="Same subject", preview_text="One", html="<p>Hello!</p>")
    assert changed.content_hash != first.content_hash


def test_empty_html_is_rejected():
    with pytest.raises(ValueError, match="no sendable content"):
        prepare_announcement_html(subject="Subject", preview_text="", html="<script>alert(1)</script>")
