"""File proxy must not block the event loop, and storage calls must fail fast."""
import asyncio
import io
import threading
import time
from unittest.mock import MagicMock

import pytest
from botocore.exceptions import ClientError, ReadTimeoutError
from httpx import AsyncClient
from starlette.datastructures import Headers, UploadFile

from app.core.config import settings
from app.services import storage
from main import app


SVG = b"<svg xmlns='http://www.w3.org/2000/svg'/>"


class _Body:
    """S3 body that supports both the old streaming iterator and a bounded read."""

    def __init__(self, data: bytes):
        self._data = data
        self._pos = 0

    def read(self, amt=None):
        if amt is None or amt < 0:
            amt = len(self._data) - self._pos
        chunk = self._data[self._pos : self._pos + amt]
        self._pos += len(chunk)
        return chunk

    def iter_chunks(self, chunk_size=1024):
        yield self._data

    def close(self):
        return None


def _object(data: bytes, content_type: str = "image/svg+xml"):
    return {
        "Body": _Body(data),
        "ContentType": content_type,
        "ContentLength": len(data),
    }


def _client_error(code: str) -> ClientError:
    return ClientError({"Error": {"Code": code, "Message": code}}, "GetObject")


@pytest.fixture(autouse=True)
def _reset_storage_state():
    if hasattr(storage, "reset_s3_client"):
        storage.reset_s3_client()
    if hasattr(storage, "reset_file_cache"):
        storage.reset_file_cache()
    yield
    if hasattr(storage, "reset_s3_client"):
        storage.reset_s3_client()
    if hasattr(storage, "reset_file_cache"):
        storage.reset_file_cache()


def _patch_s3(monkeypatch, get_object):
    client = MagicMock()
    client.get_object.side_effect = get_object
    monkeypatch.setattr(storage, "get_s3_client", lambda: client)
    return client


async def _health_while(client: AsyncClient, started: threading.Event, work: asyncio.Task):
    """Issue /health from the loop once storage has entered its slow call.

    Elapsed time is measured from the moment /health is scheduled, so a
    storage call sitting on the event loop shows up as a long wait.
    """
    loop = asyncio.get_running_loop()

    def measure():
        assert started.wait(5), "storage call did not start"
        t0 = time.perf_counter()
        response = asyncio.run_coroutine_threadsafe(client.get("/health"), loop).result(timeout=3)
        return response, time.perf_counter() - t0

    response, elapsed = await asyncio.to_thread(measure)
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert elapsed < 0.5, f"/health blocked for {elapsed:.3f}s while storage was in progress"
    return await work


@pytest.mark.asyncio
async def test_slow_storage_get_does_not_block_health(monkeypatch):
    started = threading.Event()

    def slow_get_object(*args, **kwargs):
        started.set()
        time.sleep(1.0)
        return _object(SVG)

    _patch_s3(monkeypatch, slow_get_object)

    async with AsyncClient(app=app, base_url="http://test") as client:
        file_task = asyncio.create_task(client.get("/api/files/blog/stall.svg"))
        file_response = await _health_while(client, started, file_task)

    assert file_response.status_code == 200
    assert file_response.content == SVG
    assert file_response.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert file_response.headers["content-type"].startswith("image/svg+xml")
    assert file_response.headers["content-length"] == str(len(SVG))


@pytest.mark.asyncio
async def test_slow_upload_does_not_block_health(monkeypatch):
    started = threading.Event()

    def slow_put_object(*args, **kwargs):
        started.set()
        time.sleep(1.0)

    client = MagicMock()
    client.put_object.side_effect = slow_put_object
    monkeypatch.setattr(storage, "get_s3_client", lambda: client)
    monkeypatch.setattr(settings, "S3_BUCKET", "bucket")
    monkeypatch.setattr(settings, "BACKEND_PUBLIC_URL", "http://localhost:8001")
    upload = UploadFile(
        filename="a.svg",
        file=io.BytesIO(b"<svg/>"),
        headers=Headers({"content-type": "image/svg+xml"}),
    )

    async with AsyncClient(app=app, base_url="http://test") as http:
        work = asyncio.create_task(storage.upload_image(upload, folder="blog"))
        result = await _health_while(http, started, work)

    assert result["content_type"] == "image/svg+xml"
    assert result["filename"].startswith("blog/")
    assert result["filename"].endswith(".svg")
    assert result["size"] == len(b"<svg/>")


@pytest.mark.asyncio
async def test_storage_read_timeout_returns_504(monkeypatch):
    def raise_timeout(*args, **kwargs):
        raise ReadTimeoutError(endpoint_url="https://storage.example")

    _patch_s3(monkeypatch, raise_timeout)

    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.get("/api/files/blog/slow.svg")

    assert response.status_code == 504
    assert response.json()["detail"] == "Storage request timed out"


@pytest.mark.asyncio
async def test_missing_file_is_404_and_not_cached(monkeypatch):
    calls = {"n": 0}

    def missing(*args, **kwargs):
        calls["n"] += 1
        raise _client_error("NoSuchKey")

    _patch_s3(monkeypatch, missing)

    async with AsyncClient(app=app, base_url="http://test") as client:
        first = await client.get("/api/files/blog/missing.svg")
        second = await client.get("/api/files/blog/missing.svg")

    assert first.status_code == 404
    assert second.status_code == 404
    assert first.json()["detail"] == "File not found"
    assert calls["n"] == 2


@pytest.mark.asyncio
async def test_other_s3_errors_stay_500(monkeypatch):
    def denied(*args, **kwargs):
        raise _client_error("AccessDenied")

    _patch_s3(monkeypatch, denied)

    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.get("/api/files/blog/denied.svg")

    assert response.status_code == 500
    assert response.json()["detail"] == "Failed to retrieve file"


@pytest.mark.asyncio
async def test_small_file_is_served_from_cache(monkeypatch):
    calls = {"n": 0}

    def get_object(*args, **kwargs):
        calls["n"] += 1
        return _object(SVG)

    _patch_s3(monkeypatch, get_object)

    async with AsyncClient(app=app, base_url="http://test") as client:
        first = await client.get("/api/files/blog/cached.svg")
        second = await client.get("/api/files/blog/cached.svg")

    assert first.status_code == second.status_code == 200
    assert first.content == second.content == SVG
    assert calls["n"] == 1


@pytest.mark.asyncio
async def test_concurrent_requests_for_one_file_hit_storage_once(monkeypatch):
    calls = {"n": 0}

    def get_object(*args, **kwargs):
        calls["n"] += 1
        time.sleep(0.2)
        return _object(SVG)

    _patch_s3(monkeypatch, get_object)

    async with AsyncClient(app=app, base_url="http://test") as client:
        first, second = await asyncio.gather(
            client.get("/api/files/blog/same.svg"),
            client.get("/api/files/blog/same.svg"),
        )

    assert first.status_code == second.status_code == 200
    assert first.content == second.content == SVG
    assert calls["n"] == 1


@pytest.mark.asyncio
async def test_large_file_is_not_cached(monkeypatch):
    monkeypatch.setattr(storage, "FILE_CACHE_MAX_BYTES", 4, raising=False)
    calls = {"n": 0}
    payload = b"0123456789"

    def get_object(*args, **kwargs):
        calls["n"] += 1
        return _object(payload, content_type="image/png")

    _patch_s3(monkeypatch, get_object)

    async with AsyncClient(app=app, base_url="http://test") as client:
        first = await client.get("/api/files/blog/large.png")
        second = await client.get("/api/files/blog/large.png")

    assert first.status_code == second.status_code == 200
    assert first.content == second.content == payload
    assert calls["n"] == 2


@pytest.mark.asyncio
async def test_oversized_object_fails_without_buffering_unbounded(monkeypatch):
    monkeypatch.setattr(storage, "MAX_OBJECT_BYTES", 4, raising=False)
    _patch_s3(monkeypatch, lambda *args, **kwargs: _object(b"0123456789", "image/png"))

    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.get("/api/files/blog/huge.png")

    assert response.status_code == 500
    assert response.json()["detail"] == "Failed to retrieve file"


@pytest.mark.asyncio
async def test_redis_caches_small_files_and_errors_fall_through(monkeypatch):
    class FakeRedis:
        def __init__(self):
            self.values = {}
            self.expirations = {}

        async def get(self, key):
            return self.values.get(key)

        async def set(self, key, value, ex=None):
            self.values[key] = value
            self.expirations[key] = ex

        async def delete(self, key):
            self.values.pop(key, None)

    class BoomRedis:
        async def get(self, key):
            raise RuntimeError("redis down")

        async def set(self, key, value, ex=None):
            raise RuntimeError("redis down")

    fake = FakeRedis()
    calls = {"n": 0}

    def get_object(*args, **kwargs):
        calls["n"] += 1
        return _object(SVG)

    _patch_s3(monkeypatch, get_object)
    monkeypatch.setattr(storage, "_redis_client", lambda: fake)

    async with AsyncClient(app=app, base_url="http://test") as client:
        first = await client.get("/api/files/blog/redis.svg")
        second = await client.get("/api/files/blog/redis.svg")

    assert first.content == second.content == SVG
    assert calls["n"] == 1
    assert len(fake.values) == 1
    key, payload = next(iter(fake.values.items()))
    assert key == "gcb:file:blog/redis.svg"
    assert payload.endswith(SVG)
    assert fake.expirations[key] == storage.FILE_CACHE_TTL_SECONDS

    monkeypatch.setattr(storage, "_redis_client", lambda: BoomRedis())
    if hasattr(storage, "reset_file_cache"):
        storage.reset_file_cache()
    calls["n"] = 0
    _patch_s3(monkeypatch, get_object)
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.get("/api/files/blog/redis-down.svg")
    assert response.status_code == 200
    assert response.content == SVG
    assert calls["n"] == 1


def test_s3_client_is_reused_and_times_out(monkeypatch):
    created = []

    def fake_client(service_name, **kwargs):
        created.append((service_name, kwargs))
        return object()

    monkeypatch.setattr(storage.boto3, "client", fake_client)
    monkeypatch.setattr(settings, "S3_ACCESS_KEY_ID", "key")
    monkeypatch.setattr(settings, "S3_SECRET_ACCESS_KEY", "secret")
    monkeypatch.setattr(settings, "S3_REGION", "us-east-1")
    monkeypatch.setattr(settings, "S3_ENDPOINT_URL", "https://storage.example")
    monkeypatch.setattr(settings, "S3_BUCKET", "bucket")
    storage.reset_s3_client()

    assert storage.get_s3_client() is storage.get_s3_client()
    assert len(created) == 1
    service, kwargs = created[0]
    assert service == "s3"
    assert kwargs["endpoint_url"] == "https://storage.example"
    config = kwargs["config"]
    assert config.connect_timeout == storage.S3_CONNECT_TIMEOUT_SECONDS
    assert config.connect_timeout <= 5
    assert config.read_timeout == storage.S3_READ_TIMEOUT_SECONDS
    assert config.read_timeout <= 10
    assert config.max_pool_connections == storage.S3_MAX_POOL_CONNECTIONS
    assert config.retries["mode"] == "standard"
    assert config.retries["total_max_attempts"] == storage.S3_MAX_ATTEMPTS
    assert config.retries["total_max_attempts"] <= 2

    created.clear()
    monkeypatch.setattr(settings, "S3_ENDPOINT_URL", "")
    storage.reset_s3_client()
    storage.get_s3_client()
    assert "endpoint_url" not in created[0][1]


def test_missing_s3_credentials_are_500(monkeypatch):
    monkeypatch.setattr(settings, "S3_ACCESS_KEY_ID", "")
    monkeypatch.setattr(settings, "S3_SECRET_ACCESS_KEY", "")
    storage.reset_s3_client()
    with pytest.raises(storage.HTTPException) as exc:
        storage.get_s3_client()
    assert exc.value.status_code == 500
    assert exc.value.detail == "S3 storage not configured"


@pytest.mark.asyncio
async def test_upload_timeout_returns_504(monkeypatch):
    def raise_timeout(*args, **kwargs):
        raise ReadTimeoutError(endpoint_url="https://storage.example")

    client = MagicMock()
    client.put_object.side_effect = raise_timeout
    monkeypatch.setattr(storage, "get_s3_client", lambda: client)
    upload = UploadFile(
        filename="a.svg",
        file=io.BytesIO(b"<svg/>"),
        headers=Headers({"content-type": "image/svg+xml"}),
    )

    with pytest.raises(storage.HTTPException) as exc:
        await storage.upload_image(upload, folder="blog")
    assert exc.value.status_code == 504
    assert exc.value.detail == "Storage request timed out"


@pytest.mark.asyncio
async def test_path_traversal_is_rejected():
    from app.api.v1.endpoints.files import serve_file

    with pytest.raises(storage.HTTPException) as escaped:
        await serve_file("../secret")
    assert escaped.value.status_code == 400

    with pytest.raises(storage.HTTPException) as absolute:
        await serve_file("/etc/passwd")
    assert absolute.value.status_code == 400

    with pytest.raises(storage.HTTPException) as empty:
        await serve_file("")
    assert empty.value.status_code == 400
