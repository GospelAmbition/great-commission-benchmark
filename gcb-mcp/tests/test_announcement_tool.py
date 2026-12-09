"""The announcement MCP tool calls the announcement endpoint and not the post send."""

import pytest


@pytest.mark.asyncio
async def test_send_announcement_posts_custom_fields(monkeypatch):
    from gcb_mcp import admin_api

    captured = {}

    class FakeResponse:
        is_success = True

        def json(self):
            return {"dry_run": True, "campaign_type": "announcement"}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, headers, json):
            captured["url"] = url
            captured["json"] = json
            return FakeResponse()

    monkeypatch.setattr(admin_api, "_api_base", lambda: "https://api.example.com/api")
    monkeypatch.setattr(admin_api, "_headers", lambda: {"X-API-Key": "test"})
    monkeypatch.setattr(admin_api.httpx, "AsyncClient", FakeClient)

    result = await admin_api.send_announcement_campaign(
        subject="Webinar invitation from Great Commission Benchmark",
        html="<p>Hello</p>",
        preview_text="Thursday",
        plain_text="Hello",
        audience="production",
        dry_run=False,
        confirm_production_send=True,
    )

    assert result["campaign_type"] == "announcement"
    assert captured["url"] == "https://api.example.com/api/admin/newsletter/announcements"
    assert captured["json"] == {
        "subject": "Webinar invitation from Great Commission Benchmark",
        "html": "<p>Hello</p>",
        "preview_text": "Thursday",
        "audience": "production",
        "dry_run": False,
        "confirm_production_send": True,
        "plain_text": "Hello",
    }
    assert "post_id" not in captured["json"]
    assert "force_resend" not in captured["json"]
    assert "campaign_type" not in captured["json"]


@pytest.mark.asyncio
async def test_tool_defaults_to_a_dry_run(monkeypatch):
    from gcb_mcp import server

    seen = {}

    async def fake_send(**kwargs):
        seen.update(kwargs)
        return {"dry_run": True}

    monkeypatch.setattr("gcb_mcp.admin_api.send_announcement_campaign", fake_send)

    result = await server.send_announcement_to_subscribers(
        subject="Subject",
        html="<p>Hi</p>",
    )
    assert result == {"dry_run": True}
    assert seen["dry_run"] is True
    assert seen["audience"] == "test"
    assert seen["confirm_production_send"] is False
    assert seen["preview_text"] == ""
    assert seen["plain_text"] is None
