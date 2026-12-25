import ipaddress
import socket
import time
from collections import defaultdict, deque
from io import BytesIO
from typing import Deque, Dict, Tuple
from urllib.parse import urlparse

from fastapi import HTTPException, Request, status
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_IMAGE_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
MIN_TEXT_LENGTH = 15
MAX_TEXT_LENGTH = 25000


class ValidationError(ValueError):
    """Domain validation error."""


def validate_text_input(text: str) -> str:
    cleaned = text.strip()
    if len(cleaned) < MIN_TEXT_LENGTH:
        raise ValidationError(
            f"Please provide at least {MIN_TEXT_LENGTH} characters of news text or a factual claim."
        )
    if len(cleaned) > MAX_TEXT_LENGTH:
        raise ValidationError(
            f"Submitted text exceeds the maximum limit of {MAX_TEXT_LENGTH:,} characters."
        )
    return cleaned


def is_private_ip(ip_str: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
        return (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        )
    except ValueError:
        return True


def validate_public_url(url: str) -> str:
    cleaned = url.strip()
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValidationError("Please enter a valid HTTP or HTTPS news article URL.")

    hostname = parsed.hostname
    if not hostname:
        raise ValidationError("Invalid URL hostname.")

    lower_host = hostname.lower()
    if lower_host in {"localhost", "127.0.0.1", "0.0.0.0", "::1"} or lower_host.endswith(".local"):
        raise ValidationError("Private or local network URLs are not permitted.")

    try:
        addr_info = socket.getaddrinfo(hostname, None)
        for info in addr_info:
            ip_addr = info[4][0]
            if is_private_ip(ip_addr):
                raise ValidationError("URL resolves to a restricted private or internal network address.")
    except socket.gaierror as exc:
        raise ValidationError(f"Could not resolve hostname '{hostname}'.") from exc

    return cleaned


def validate_image_upload(filename: str, content_type: str, data: bytes, max_bytes: int) -> Tuple[str, bytes]:
    if not data:
        raise ValidationError("Uploaded image file is empty.")
    if len(data) > max_bytes:
        max_mb = max_bytes // (1024 * 1024)
        raise ValidationError(f"Image exceeds maximum allowed size of {max_mb} MB.")

    ext = ""
    if filename and "." in filename:
        ext = "." + filename.rsplit(".", 1)[-1].lower()

    if ext and ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError("Unsupported file extension. Allowed formats: JPG, JPEG, PNG, WEBP.")

    if content_type and content_type.lower() not in ALLOWED_IMAGE_MIME_TYPES:
        raise ValidationError("Unsupported MIME type. Allowed formats: JPG, JPEG, PNG, WEBP.")

    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img:
            fmt = (img.format or "").upper()
            if fmt not in {"JPEG", "PNG", "WEBP"}:
                raise ValidationError("Uploaded file is not a valid JPG, PNG, or WEBP image.")
            mime = f"image/{fmt.lower()}"
    except (UnidentifiedImageError, OSError) as exc:
        raise ValidationError("The uploaded file appears corrupted or is not a valid image.") from exc

    return mime, data


class InMemoryRateLimiter:
    """Sliding-window per-IP rate limiter."""

    def __init__(self, max_requests: int = 20, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, request: Request) -> None:
        forwarded = request.headers.get("x-forwarded-for")
        client_ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "unknown")
        now = time.monotonic()
        bucket = self._hits[client_ip]
        while bucket and now - bucket[0] > self.window_seconds:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many verification requests. Please wait a minute and try again.",
            )
        bucket.append(now)
