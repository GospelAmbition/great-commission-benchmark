"""Light sanitizing for one-off announcement HTML.

Newsletter and highlight posts still go through ``markdown_email``, which strips
style attributes and structural tags. Announcements are ready-made email HTML,
so this cleaner keeps inline styles, tables, and links, and drops scripts,
event handlers, and active content.

Fragments are wrapped in the standard email frame without a "View in browser"
link, because an announcement has no public insights page. A complete HTML
document is left standalone so its layout is not nested inside a second shell.
Either way, the MailerLite unsubscribe token and the sponsor line are present.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from html import escape

import bleach

from app.services.markdown_email import SPONSOR_ATTRIBUTION, wrap_email_shell
from app.services.newsletter_links import newsletter_footer

# Create and update campaign, checked against MailerLite's docs on 2026-12-09:
# emails[] accepts subject, from, from_name, reply_to, content, editor, and
# template_id. There is no preview_text or preheader field. Custom HTML
# preheaders belong in the message. Automation emails do have preheader, and
# MailerLite rejects it for custom HTML builders.
MAILERLITE_CAMPAIGN_PREVIEW_FIELD: str | None = None

_ALLOWED_TAGS = frozenset(
    {
        "a",
        "b",
        "blockquote",
        "body",
        "br",
        "center",
        "div",
        "em",
        "h1",
        "h2",
        "h3",
        "h4",
        "head",
        "hr",
        "html",
        "i",
        "img",
        "li",
        "meta",
        "ol",
        "p",
        "span",
        "strong",
        "table",
        "tbody",
        "td",
        "th",
        "thead",
        "title",
        "tr",
        "u",
        "ul",
    }
)

_GLOBAL_ATTRIBUTES = ["style", "class", "align", "title", "dir", "lang", "role"]

_ALLOWED_ATTRIBUTES = {
    "*": _GLOBAL_ATTRIBUTES,
    "a": ["href", "rel", "target", "title", "style", "class", "role"],
    "img": ["src", "alt", "width", "height", "style", "class"],
    "td": ["align", "valign", "width", "height", "bgcolor", "colspan", "rowspan", "style", "class", "role"],
    "th": ["align", "valign", "width", "height", "bgcolor", "colspan", "rowspan", "style", "class", "role"],
    "table": ["role", "cellpadding", "cellspacing", "border", "width", "height", "align", "bgcolor", "style", "class"],
    "tr": ["align", "valign", "bgcolor", "style", "class"],
    "meta": ["charset"],
}

_ALLOWED_CSS = frozenset(
    {
        "background-color",
        "border",
        "border-bottom",
        "border-collapse",
        "border-color",
        "border-left",
        "border-radius",
        "border-right",
        "border-spacing",
        "border-style",
        "border-top",
        "border-width",
        "color",
        "display",
        "font",
        "font-family",
        "font-size",
        "font-style",
        "font-weight",
        "height",
        "letter-spacing",
        "line-height",
        "list-style-type",
        "margin",
        "margin-bottom",
        "margin-left",
        "margin-right",
        "margin-top",
        "max-height",
        "max-width",
        "min-height",
        "min-width",
        "mso-hide",
        "mso-line-height-rule",
        "mso-padding-alt",
        "mso-table-lspace",
        "mso-table-rspace",
        "opacity",
        "overflow",
        "padding",
        "padding-bottom",
        "padding-left",
        "padding-right",
        "padding-top",
        "text-align",
        "text-decoration",
        "text-transform",
        "vertical-align",
        "white-space",
        "width",
    }
)

_UNSAFE_CSS = re.compile(
    r"expression\s*\(|url\s*\(|javascript:|@import|behavior\s*:|-moz-binding|<|>|\\|/\*",
    re.IGNORECASE,
)
_SAFE_CSS_VALUE = re.compile(r"[a-zA-Z0-9#(),.%\s'\"!/_+-]+")
_HIDDEN_PREVIEW = re.compile(r"display\s*:\s*none", re.IGNORECASE)
_ACTIVE_CONTENT = re.compile(
    r"<(script|style|iframe|object|embed|noscript|form)\b[^>]*>.*?</\1\s*>",
    re.IGNORECASE | re.DOTALL,
)
_ACTIVE_UNCLOSED = re.compile(
    r"<(script|style|iframe|object|embed|noscript|form)\b[^>]*>.*",
    re.IGNORECASE | re.DOTALL,
)


def _split_declarations(style: str) -> list[str]:
    parts: list[str] = []
    current: list[str] = []
    depth = 0
    for char in style or "":
        if char == "(":
            depth += 1
        elif char == ")" and depth:
            depth -= 1
        if char == ";" and depth == 0:
            parts.append("".join(current))
            current = []
        else:
            current.append(char)
    if current:
        parts.append("".join(current))
    return parts


class _AnnouncementStyleSanitizer:
    """Keep a short allow-list of email CSS declarations.

    Bleach's CSS helper imports tinycss2, which this backend does not install.
    Declaration splitting is enough for inline email styles.
    """

    def sanitize_css(self, style: str) -> str:
        kept: list[str] = []
        for part in _split_declarations(style):
            if ":" not in part:
                continue
            prop, _, raw = part.partition(":")
            prop = prop.strip().lower()
            raw = raw.strip()
            important = raw.lower().endswith("!important")
            if important:
                raw = raw[: -len("!important")].strip()
            if prop not in _ALLOWED_CSS or not raw or len(raw) > 300:
                continue
            if _UNSAFE_CSS.search(raw) or not _SAFE_CSS_VALUE.fullmatch(raw):
                continue
            suffix = " !important" if important else ""
            kept.append(f"{prop}:{raw}{suffix}")
        return ";".join(kept)


def announcement_content_hash(subject: str, sanitized_html: str) -> str:
    """Identity of an announcement for duplicate protection.

    The hash is the stripped subject plus the sanitized operator HTML, before
    the preview preheader, the email frame, and the compliance footer. Those
    additions are constant, so a retry of the same subject and HTML still
    matches. Preview text is not part of the hash.
    """
    material = f"{subject.strip()}\n{sanitized_html}"
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def _is_full_document(html: str) -> bool:
    head = html.lstrip()[:300].lower()
    return head.startswith("<!doctype") or head.startswith("<html")


def _hidden_preview_present(html: str, preview_text: str) -> bool:
    index = html.find(preview_text)
    if index < 0:
        return False
    window = html[max(0, index - 500):index]
    return _HIDDEN_PREVIEW.search(window) is not None


def _preheader_html(preview_text: str) -> str:
    safe = escape(preview_text)
    return (
        '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;'
        f'font-size:1px;line-height:1px;color:#ffffff;opacity:0;">{safe}</div>'
    )


def _compliance_footer() -> str:
    return (
        '<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />'
        f"{newsletter_footer('{$unsubscribe}')}"
        '<p style="font-size:12px;line-height:1.5;color:#666;margin:12px 0 0;">'
        f"{escape(SPONSOR_ATTRIBUTION)}"
        "</p>"
    )


def _append_before_body_end(html: str, snippet: str) -> str:
    match = re.search(r"</body\s*>", html, flags=re.IGNORECASE)
    if not match:
        return html + snippet
    return html[:match.start()] + snippet + html[match.start():]


def _ensure_compliance(html: str) -> str:
    extra = ""
    if "{$unsubscribe}" not in html:
        extra += _compliance_footer()
    elif SPONSOR_ATTRIBUTION not in html:
        extra += (
            '<p style="font-size:12px;line-height:1.5;color:#666;margin:12px 0 0;">'
            f"{escape(SPONSOR_ATTRIBUTION)}</p>"
        )
    if not extra:
        return html
    return _append_before_body_end(html, extra)


def _drop_active_content(html: str) -> str:
    """Remove executable and embedded content, including the text inside it."""
    previous = None
    current = html or ""
    while current != previous:
        previous = current
        current = _ACTIVE_CONTENT.sub("", current)
    return _ACTIVE_UNCLOSED.sub("", current)


def _standalone_document(title: str, body: str) -> str:
    """Minimal document for a ready-made email, without the newsletter card."""
    return (
        "<!DOCTYPE html>\n"
        f'<html lang="en"><head><meta charset="utf-8"/><title>{escape(title)}</title></head>'
        f"<body>{body}</body></html>"
    )


def sanitize_announcement_html(html: str) -> str:
    cleaned = bleach.clean(
        _drop_active_content(html),
        tags=_ALLOWED_TAGS,
        attributes=_ALLOWED_ATTRIBUTES,
        protocols=["http", "https", "mailto"],
        strip=True,
        css_sanitizer=_AnnouncementStyleSanitizer(),
    )
    return cleaned.strip()


@dataclass(frozen=True)
class PreparedAnnouncement:
    subject: str
    preview_text: str
    html: str
    content_hash: str
    wrapped_in_frame: bool
    preview_text_delivery: str


def prepare_announcement_html(*, subject: str, preview_text: str, html: str) -> PreparedAnnouncement:
    """Sanitize operator HTML and add the preheader and compliance footer."""
    subject = " ".join((subject or "").split())
    preview_text = " ".join((preview_text or "").split())
    if not subject:
        raise ValueError("Subject is required")
    if len(subject) > 255:
        raise ValueError("Subject must be 255 characters or fewer")
    if len(preview_text) > 255:
        raise ValueError("Preview text must be 255 characters or fewer")
    if not (html or "").strip():
        raise ValueError("HTML is required")

    full_document = _is_full_document(html)
    sanitized = sanitize_announcement_html(html)
    visible_text = re.sub(r"<[^>]+>", "", sanitized).strip()
    lowered = sanitized.lower()
    if not sanitized or (not visible_text and "<img" not in lowered and "<a " not in lowered):
        raise ValueError("HTML has no sendable content after sanitizing")

    content_hash = announcement_content_hash(subject, sanitized)
    if preview_text and _hidden_preview_present(sanitized, preview_text):
        delivery = "operator_html"
        with_preview = sanitized
    elif preview_text:
        delivery = "html_preheader"
        with_preview = _preheader_html(preview_text) + sanitized
    else:
        delivery = "none"
        with_preview = sanitized

    if full_document:
        # Bleach parses fragments, so a supplied document loses its html/body
        # shell. Rebuild a plain document instead of the newsletter card so the
        # operator's layout is not nested inside the standard frame.
        rendered = _ensure_compliance(_standalone_document(subject, with_preview))
        wrapped = False
    else:
        rendered = wrap_email_shell(
            with_preview,
            title=subject,
            web_version_url=None,
            footer_html=newsletter_footer("{$unsubscribe}"),
        )
        wrapped = True

    if "{$unsubscribe}" not in rendered or SPONSOR_ATTRIBUTION not in rendered:
        raise ValueError("Announcement HTML is missing the required unsubscribe footer")

    return PreparedAnnouncement(
        subject=subject,
        preview_text=preview_text,
        html=rendered,
        content_hash=content_hash,
        wrapped_in_frame=wrapped,
        preview_text_delivery=delivery,
    )
