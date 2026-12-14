"""S3-compatible storage for image uploads (Railway Simple Storage or AWS S3).

Railway buckets are private and do not support public ACLs, so files are
served through /api/files/{path}.

The API runs as one uvicorn worker. Synchronous boto3 calls inside an
async route block that worker's event loop, which stalls every request
including /health. Storage I/O therefore runs on a dedicated thread pool,
with short connect/read timeouts, and small immutable objects are cached.
"""
import asyncio
import logging
import threading
import time
import uuid
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from typing import Optional

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError, ConnectTimeoutError, ReadTimeoutError
from fastapi import HTTPException, UploadFile
from fastapi.responses import Response

from app.core.config import settings

logger = logging.getLogger(__name__)

# Botocore's defaults are a 60s connect timeout, a 60s read timeout, and
# legacy retries (up to 5 attempts). One stalled GetObject can occupy the
# process for well over a minute. These bounds fail that call in about
# 10s (two attempts) without touching the event loop.
S3_CONNECT_TIMEOUT_SECONDS = 5
S3_READ_TIMEOUT_SECONDS = 5
S3_MAX_ATTEMPTS = 2  # total attempts, including the first try
S3_MAX_POOL_CONNECTIONS = 20
S3_EXECUTOR_WORKERS = 20

# Blog pages request 30-45 thumbnail SVGs at once. The pool matches the
# worker count so those calls reuse connections instead of blocking for one.
S3_CLIENT_CONFIG = Config(
    connect_timeout=S3_CONNECT_TIMEOUT_SECONDS,
    read_timeout=S3_READ_TIMEOUT_SECONDS,
    retries={"mode": "standard", "total_max_attempts": S3_MAX_ATTEMPTS},
    max_pool_connections=S3_MAX_POOL_CONNECTIONS,
    tcp_keepalive=True,
)

# Filenames are immutable UUIDs. Cache the small ones (thumbnail SVGs are
# a few KB) so a page load does not fan out to storage every time.
FILE_CACHE_MAX_BYTES = 256 * 1024
FILE_CACHE_TTL_SECONDS = 24 * 60 * 60
_MEMORY_CACHE_MAX_ITEMS = 256
_FILE_CACHE_KEY_PREFIX = "gcb:file:"

# Uploads are capped at 10MB. Stop buffering well above that so a huge
# bucket object cannot exhaust worker memory. The client still gets the
# same 500 detail as any other failed retrieval.
MAX_OBJECT_BYTES = 32 * 1024 * 1024

_CACHE_CONTROL = "public, max-age=31536000, immutable"
_STORAGE_TIMEOUTS = (ConnectTimeoutError, ReadTimeoutError)

_S3_EXECUTOR = ThreadPoolExecutor(
    max_workers=S3_EXECUTOR_WORKERS,
    thread_name_prefix="gcb-s3",
)

_client_lock = threading.Lock()
_s3_client = None
_inflight_guard = threading.Lock()
_inflight: dict[str, asyncio.Task] = {}
_redis = None
_redis_loop_id: Optional[int] = None

# Content type to extension mapping for validation
ALLOWED_IMAGE_TYPES = {
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "image/gif": [".gif"],
    "image/webp": [".webp"],
    "image/svg+xml": [".svg"],
}


class _MemoryFileCache:
    """Process-local cache used when REDIS_URL is unset."""

    def __init__(self) -> None:
        self._items: OrderedDict[str, tuple[float, str, bytes]] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, filename: str) -> Optional[tuple[str, bytes]]:
        now = time.monotonic()
        with self._lock:
            item = self._items.get(filename)
            if item is None:
                return None
            expires, content_type, data = item
            if expires <= now:
                self._items.pop(filename, None)
                return None
            self._items.move_to_end(filename)
            return content_type, data

    def set(self, filename: str, content_type: str, data: bytes) -> None:
        expires = time.monotonic() + FILE_CACHE_TTL_SECONDS
        with self._lock:
            self._items[filename] = (expires, content_type, data)
            self._items.move_to_end(filename)
            while len(self._items) > _MEMORY_CACHE_MAX_ITEMS:
                self._items.popitem(last=False)

    def delete(self, filename: str) -> None:
        with self._lock:
            self._items.pop(filename, None)

    def clear(self) -> None:
        with self._lock:
            self._items.clear()


_memory_cache = _MemoryFileCache()


def reset_s3_client() -> None:
    """Drop the cached client. Tests use this after changing settings."""
    global _s3_client
    with _client_lock:
        _s3_client = None


def reset_file_cache() -> None:
    """Drop cached files and in-flight loads. Tests use this for isolation."""
    global _redis, _redis_loop_id
    _memory_cache.clear()
    with _inflight_guard:
        _inflight.clear()
    _redis = None
    _redis_loop_id = None


def _redis_client():
    """Binary Redis client, or None when Redis is not configured.

    A hung Redis must not block file serving: the socket timeouts match the
    rest of the app (2s) and cache errors fall through to storage.
    """
    global _redis, _redis_loop_id
    url = settings.REDIS_URL
    if not url:
        return None
    loop = asyncio.get_running_loop()
    loop_id = id(loop)
    if _redis is None or _redis_loop_id != loop_id:
        import redis.asyncio as aioredis

        _redis = aioredis.from_url(
            url,
            decode_responses=False,
            socket_connect_timeout=2,
            socket_timeout=2,
            retry_on_timeout=False,
            health_check_interval=30,
            max_connections=20,
        )
        _redis_loop_id = loop_id
    return _redis


def _file_cache_key(filename: str) -> str:
    return f"{_FILE_CACHE_KEY_PREFIX}{filename}"


def _pack(content_type: str, data: bytes) -> bytes:
    header = content_type.encode("ascii", "replace").replace(b"\n", b"")
    return header + b"\n" + data


def _unpack(raw: bytes) -> Optional[tuple[str, bytes]]:
    header, sep, body = raw.partition(b"\n")
    if not sep:
        return None
    try:
        content_type = header.decode("ascii")
    except UnicodeDecodeError:
        return None
    return content_type or "application/octet-stream", body


async def _cache_get(filename: str) -> Optional[tuple[str, bytes]]:
    client = _redis_client()
    if client is None:
        return _memory_cache.get(filename)
    try:
        raw = await client.get(_file_cache_key(filename))
    except Exception as exc:
        logger.warning("File cache read failed for %s: %s", filename, exc)
        return None
    if not raw:
        return None
    if isinstance(raw, str):
        raw = raw.encode()
    return _unpack(raw)


async def _cache_set(filename: str, content_type: str, data: bytes) -> None:
    if len(data) > FILE_CACHE_MAX_BYTES:
        return
    client = _redis_client()
    if client is None:
        _memory_cache.set(filename, content_type, data)
        return
    try:
        await client.set(
            _file_cache_key(filename),
            _pack(content_type, data),
            ex=FILE_CACHE_TTL_SECONDS,
        )
    except Exception as exc:
        logger.warning("File cache write failed for %s: %s", filename, exc)


async def _cache_delete(filename: str) -> None:
    _memory_cache.delete(filename)
    client = _redis_client()
    if client is None:
        return
    try:
        await client.delete(_file_cache_key(filename))
    except Exception as exc:
        logger.warning("File cache delete failed for %s: %s", filename, exc)


def get_s3_client():
    """Return the shared S3 client (Railway Simple Storage or AWS S3).

    boto3 clients are safe to share across threads. Building a new client
    per request discards the connection pool and does that work on the caller.
    """
    global _s3_client
    if _s3_client is not None:
        return _s3_client
    with _client_lock:
        if _s3_client is not None:
            return _s3_client
        if not settings.S3_ACCESS_KEY_ID or not settings.S3_SECRET_ACCESS_KEY:
            raise HTTPException(status_code=500, detail="S3 storage not configured")
        kwargs = {
            "aws_access_key_id": settings.S3_ACCESS_KEY_ID,
            "aws_secret_access_key": settings.S3_SECRET_ACCESS_KEY,
            "region_name": settings.S3_REGION,
            "config": S3_CLIENT_CONFIG,
        }
        if settings.S3_ENDPOINT_URL:
            kwargs["endpoint_url"] = settings.S3_ENDPOINT_URL
        _s3_client = boto3.client("s3", **kwargs)
        return _s3_client


def get_public_url(filename: str) -> str:
    """Generate public URL for an uploaded file via backend proxy.

    Railway buckets are private, so we serve files through the backend.
    URLs are in format: {BACKEND_PUBLIC_URL}/api/files/{filename}
    """
    base = settings.BACKEND_PUBLIC_URL.rstrip("/")
    return f"{base}/api/files/{filename}"


async def _call_s3(func, *args):
    """Run a boto3 call on the storage pool, never on the event loop."""
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(_S3_EXECUTOR, func, *args)


def _read_limited(body) -> bytes:
    limit = MAX_OBJECT_BYTES
    chunks = []
    total = 0
    while total <= limit:
        chunk = body.read(min(64 * 1024, limit - total + 1))
        if not chunk:
            break
        chunks.append(chunk)
        total += len(chunk)
    if total > limit:
        logger.error("S3 object exceeds %s bytes", limit)
        raise HTTPException(status_code=500, detail="Failed to retrieve file")
    return b"".join(chunks)


def _fetch_object(filename: str) -> tuple[bytes, str]:
    client = get_s3_client()
    response = client.get_object(Bucket=settings.S3_BUCKET, Key=filename)
    body = response["Body"]
    try:
        data = _read_limited(body)
    finally:
        close = getattr(body, "close", None)
        if close is not None:
            close()
    content_type = response.get("ContentType") or "application/octet-stream"
    return data, content_type


def _put_object(filename: str, content: bytes, content_type: str) -> None:
    get_s3_client().put_object(
        Bucket=settings.S3_BUCKET,
        Key=filename,
        Body=content,
        ContentType=content_type,
    )


def _delete_object(filename: str) -> None:
    get_s3_client().delete_object(Bucket=settings.S3_BUCKET, Key=filename)


def _timeout_error(exc: Exception, action: str, filename: str) -> HTTPException:
    logger.warning("S3 %s timed out for %s: %s", action, filename, exc)
    return HTTPException(status_code=504, detail="Storage request timed out")


def _file_response(data: bytes, content_type: str) -> Response:
    return Response(
        content=data,
        media_type=content_type or "application/octet-stream",
        headers={"Cache-Control": _CACHE_CONTROL},
    )


def _forget_inflight(filename: str, task: asyncio.Task) -> None:
    with _inflight_guard:
        if _inflight.get(filename) is task:
            _inflight.pop(filename, None)
    if task.cancelled():
        return
    # Retrieve the error so a client disconnect does not log "never retrieved".
    task.exception()


async def _load_from_storage(filename: str) -> tuple[bytes, str]:
    try:
        data, content_type = await _call_s3(_fetch_object, filename)
    except HTTPException:
        raise
    except ClientError as exc:
        error_code = exc.response.get("Error", {}).get("Code", "")
        if error_code == "NoSuchKey":
            raise HTTPException(status_code=404, detail="File not found") from exc
        logger.error("S3 get error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to retrieve file") from exc
    except _STORAGE_TIMEOUTS as exc:
        raise _timeout_error(exc, "get", filename) from exc

    await _cache_set(filename, content_type, data)
    return data, content_type


async def get_file(filename: str) -> Response:
    """Fetch a file from storage and return it with a long-lived cache header.

    Concurrent requests for the same key share one storage call. A slow or
    timed-out call fails that request only; it does not block /health.
    """
    cached = await _cache_get(filename)
    if cached is not None:
        content_type, data = cached
        return _file_response(data, content_type)

    loop = asyncio.get_running_loop()
    with _inflight_guard:
        task = _inflight.get(filename)
        if task is None or task.done() or task.get_loop() is not loop:
            task = loop.create_task(_load_from_storage(filename))
            _inflight[filename] = task
            task.add_done_callback(lambda done, key=filename: _forget_inflight(key, done))

    data, content_type = await task
    return _file_response(data, content_type)


async def upload_image(
    file: UploadFile,
    folder: str = "blog",
    allowed_types: Optional[list] = None,
) -> dict:
    """
    Upload an image to S3-compatible storage

    Args:
        file: The uploaded file
        folder: S3 folder/prefix to store the file
        allowed_types: List of allowed MIME types

    Returns:
        dict with url, filename, size, content_type
    """
    if allowed_types is None:
        allowed_types = list(ALLOWED_IMAGE_TYPES.keys())

    # Normalise SVG content type: some HTTP clients (e.g. httpx, curl) send
    # text/xml, application/xml, or application/octet-stream for .svg files.
    # Detect by extension and canonicalise before validation.
    content_type = file.content_type or ""
    if (
        file.filename
        and file.filename.lower().endswith(".svg")
        and content_type not in ("image/svg+xml",)
    ):
        content_type = "image/svg+xml"

    # Validate content type
    if content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type. Allowed types: {', '.join(allowed_types)}",
        )

    # Generate unique filename
    file_ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    unique_filename = f"{folder}/{uuid.uuid4()}.{file_ext}"

    # Read file content
    content = await file.read()
    file_size = len(content)

    # Check file size (max 10MB)
    max_size = 10 * 1024 * 1024  # 10MB
    if file_size > max_size:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size is {max_size // (1024 * 1024)}MB",
        )

    try:
        await _call_s3(_put_object, unique_filename, content, content_type)
    except ClientError as exc:
        logger.error("S3 upload error: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Failed to upload image to storage",
        ) from exc
    except _STORAGE_TIMEOUTS as exc:
        raise _timeout_error(exc, "upload", unique_filename) from exc

    url = get_public_url(unique_filename)
    logger.info("Uploaded image to storage: %s", unique_filename)
    return {
        "url": url,
        "filename": unique_filename,
        "size": file_size,
        "content_type": content_type,
    }


async def delete_image(filename: str) -> bool:
    """
    Delete an image from S3-compatible storage

    Args:
        filename: The S3 key/filename to delete

    Returns:
        True if deleted successfully
    """
    try:
        await _call_s3(_delete_object, filename)
    except ClientError as exc:
        logger.error("S3 delete error: %s", exc)
        return False
    except _STORAGE_TIMEOUTS as exc:
        logger.warning("S3 delete timed out for %s: %s", filename, exc)
        return False

    await _cache_delete(filename)
    logger.info("Deleted image from storage: %s", filename)
    return True
