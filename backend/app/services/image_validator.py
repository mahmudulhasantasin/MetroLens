"""In-memory image validation and EXIF stripping (zero local disk writes)."""

from __future__ import annotations

import asyncio
import io
import warnings
from dataclasses import dataclass

from fastapi import UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.errors import AppError

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
FORMAT_TO_MIME = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
}
MIN_IMAGE_DIM = 64
MAX_IMAGE_DIM = 4096
MAX_IMAGE_PIXELS = MAX_IMAGE_DIM * MAX_IMAGE_DIM

# Guard Pillow against decompression bombs before decoding pixels.
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS

# Bound concurrent full-frame image decodes/re-encodes on 512 MB hosts.
_IMAGE_PROCESS_SEMAPHORE = asyncio.Semaphore(2)


@dataclass(frozen=True)
class ValidatedImage:
    """Validated in-memory RGB image and EXIF-stripped clean bytes."""

    rgb_image: Image.Image
    clean_bytes: bytes
    mime_type: str
    extension: str
    width: int
    height: int


def _sniff_magic_format(raw: bytes) -> str | None:
    if len(raw) >= 3 and raw[:3] == b"\xff\xd8\xff":
        return "JPEG"
    if len(raw) >= 8 and raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "PNG"
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "WEBP"
    return None


async def read_and_validate_image(upload: UploadFile, max_bytes: int) -> ValidatedImage:
    """Read an uploaded image into memory, validate magic bytes/dims, and strip EXIF."""
    filename = (upload.filename or "").lower()
    if "." in filename:
        ext = "." + filename.rsplit(".", 1)[-1]
        if ext not in ALLOWED_EXTENSIONS:
            raise AppError(
                "INVALID_IMAGE_EXTENSION",
                "Unsupported file extension. Allowed: .jpg, .jpeg, .png, .webp.",
                status.HTTP_400_BAD_REQUEST,
            )

    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(256 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise AppError(
                "PAYLOAD_TOO_LARGE",
                f"Uploaded image exceeds the {max_bytes // (1024 * 1024)} MB limit.",
                status.HTTP_413_CONTENT_TOO_LARGE,
            )
        chunks.append(chunk)

    raw = b"".join(chunks)
    if not raw:
        raise AppError("EMPTY_FILE", "Uploaded file is empty.", status.HTTP_400_BAD_REQUEST)

    sniffed = _sniff_magic_format(raw)
    if sniffed is None:
        raise AppError(
            "INVALID_IMAGE_TYPE",
            "File magic bytes do not match JPEG, PNG, or WebP.",
            status.HTTP_400_BAD_REQUEST,
        )

    try:
        async with _IMAGE_PROCESS_SEMAPHORE:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(io.BytesIO(raw)) as probe:
                    probe.verify()
                with Image.open(io.BytesIO(raw)) as opened:
                    fmt = (opened.format or "").upper()
                    if fmt not in FORMAT_TO_MIME or fmt != sniffed:
                        raise AppError(
                            "INVALID_IMAGE_TYPE",
                            "Image container format does not match supported JPEG/PNG/WebP types.",
                            status.HTTP_400_BAD_REQUEST,
                        )
                    raw_w, raw_h = opened.size
                    if raw_w < MIN_IMAGE_DIM or raw_h < MIN_IMAGE_DIM:
                        raise AppError(
                            "IMAGE_TOO_SMALL",
                            f"Image dimensions must be at least {MIN_IMAGE_DIM}x{MIN_IMAGE_DIM} pixels.",
                            status.HTTP_400_BAD_REQUEST,
                        )
                    if (
                        raw_w > MAX_IMAGE_DIM
                        or raw_h > MAX_IMAGE_DIM
                        or (raw_w * raw_h) > MAX_IMAGE_PIXELS
                    ):
                        raise AppError(
                            "IMAGE_TOO_LARGE",
                            f"Image dimensions cannot exceed {MAX_IMAGE_DIM}x{MAX_IMAGE_DIM} pixels.",
                            status.HTTP_400_BAD_REQUEST,
                        )
                    transposed = ImageOps.exif_transpose(opened)
                    rgb = transposed.convert("RGB")
    except AppError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, Image.DecompressionBombWarning, OSError) as exc:
        raise AppError(
            "CORRUPT_IMAGE",
            "Uploaded image could not be decoded safely.",
            status.HTTP_400_BAD_REQUEST,
        ) from exc

    width, height = rgb.size
    if width < MIN_IMAGE_DIM or height < MIN_IMAGE_DIM:
        raise AppError(
            "IMAGE_TOO_SMALL",
            f"Image dimensions must be at least {MIN_IMAGE_DIM}x{MIN_IMAGE_DIM} pixels.",
            status.HTTP_400_BAD_REQUEST,
        )
    if width > MAX_IMAGE_DIM or height > MAX_IMAGE_DIM:
        raise AppError(
            "IMAGE_TOO_LARGE",
            f"Image dimensions cannot exceed {MAX_IMAGE_DIM}x{MAX_IMAGE_DIM} pixels.",
            status.HTTP_400_BAD_REQUEST,
        )

    mime_type, ext = FORMAT_TO_MIME[fmt]
    out_buf = io.BytesIO()
    if fmt == "JPEG":
        rgb.save(out_buf, format="JPEG", quality=90, optimize=True)
    elif fmt == "PNG":
        rgb.save(out_buf, format="PNG", optimize=True)
    else:
        rgb.save(out_buf, format="WEBP", quality=90)

    return ValidatedImage(
        rgb_image=rgb,
        clean_bytes=out_buf.getvalue(),
        mime_type=mime_type,
        extension=ext,
        width=width,
        height=height,
    )
