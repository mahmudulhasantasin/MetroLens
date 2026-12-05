"""Private Supabase Storage service for image uploads and short-lived signed URLs."""

from __future__ import annotations

import logging
import uuid

from fastapi import status
from supabase import Client, create_client

from app.core.config import Settings, get_settings
from app.core.errors import AppError

logger = logging.getLogger(__name__)
SIGNED_URL_TTL_SECONDS = 1800


class StorageService:
    """Server-side Storage wrapper using Supabase service_role credentials."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client: Client | None = None

    def _get_client(self) -> Client:
        if self._client is None:
            if not self._settings.supabase_url or not self._settings.supabase_service_role_key:
                raise AppError(
                    "STORAGE_NOT_CONFIGURED",
                    "Supabase Storage credentials are not configured.",
                    status.HTTP_500_INTERNAL_SERVER_ERROR,
                )
            self._client = create_client(
                self._settings.supabase_url,
                self._settings.supabase_service_role_key,
            )
        return self._client

    def _upload_object(
        self,
        object_path: str,
        clean_bytes: bytes,
        mime_type: str,
    ) -> str:
        """Upload EXIF-stripped image bytes to a private Storage object key."""
        client = self._get_client()
        try:
            client.storage.from_(self._settings.supabase_storage_bucket).upload(
                path=object_path,
                file=clean_bytes,
                file_options={"content-type": mime_type, "upsert": "false"},
            )
            return object_path
        except Exception as exc:
            logger.exception("Supabase Storage upload failed")
            raise AppError(
                "STORAGE_UPLOAD_FAILED",
                "Failed to persist image to private storage.",
                status.HTTP_502_BAD_GATEWAY,
            ) from exc

    def upload_report_image(
        self,
        user_id: uuid.UUID,
        clean_bytes: bytes,
        extension: str,
        mime_type: str,
    ) -> str:
        """Upload EXIF-stripped citizen report image to a private UUID key."""
        object_path = f"reports/{user_id}/{uuid.uuid4()}{extension}"
        return self._upload_object(object_path, clean_bytes, mime_type)

    def upload_resolution_image(
        self,
        report_id: uuid.UUID,
        clean_bytes: bytes,
        extension: str,
        mime_type: str,
    ) -> str:
        """Upload EXIF-stripped resolution evidence image to a private UUID key."""
        object_path = f"resolutions/{report_id}/{uuid.uuid4()}{extension}"
        return self._upload_object(object_path, clean_bytes, mime_type)

    def create_signed_url(self, object_path: str, expires_in: int = SIGNED_URL_TTL_SECONDS) -> str | None:
        """Generate a short-lived signed URL for authorized owner/admin viewing."""
        if not self._settings.supabase_url or not self._settings.supabase_service_role_key:
            return None
        try:
            client = self._get_client()
            res = client.storage.from_(self._settings.supabase_storage_bucket).create_signed_url(
                object_path,
                expires_in,
            )
            if isinstance(res, dict):
                return res.get("signedURL") or res.get("signedUrl")
            return None
        except Exception:
            logger.warning("Failed to sign storage URL for %s", object_path)
            return None

    def create_signed_urls(
        self,
        object_paths: list[str],
        expires_in: int = SIGNED_URL_TTL_SECONDS,
    ) -> dict[str, str | None]:
        """Batch-generate short-lived signed URLs to avoid N+1 Storage requests."""
        unique_paths = list(dict.fromkeys(p for p in object_paths if p))
        if not unique_paths or not self._settings.supabase_url or not self._settings.supabase_service_role_key:
            return {p: None for p in unique_paths}
        if len(unique_paths) == 1:
            p = unique_paths[0]
            return {p: self.create_signed_url(p, expires_in=expires_in)}

        try:
            client = self._get_client()
            bucket = client.storage.from_(self._settings.supabase_storage_bucket)
            if hasattr(bucket, "create_signed_urls"):
                res = bucket.create_signed_urls(unique_paths, expires_in)
                mapped: dict[str, str | None] = {}
                if isinstance(res, list):
                    for item in res:
                        if isinstance(item, dict):
                            path = item.get("path")
                            url = item.get("signedURL") or item.get("signedUrl")
                            if isinstance(path, str):
                                mapped[path] = url
                return {p: mapped.get(p) for p in unique_paths}
        except Exception:
            logger.warning("Batch signed URL generation failed; falling back to single-item signing")

        return {p: self.create_signed_url(p, expires_in=expires_in) for p in unique_paths}

    def delete_object(self, object_path: str) -> None:
        """Best-effort cleanup if database persistence fails after upload."""
        try:
            client = self._get_client()
            client.storage.from_(self._settings.supabase_storage_bucket).remove([object_path])
        except Exception:
            logger.warning("Failed best-effort storage cleanup for %s", object_path)


_storage: StorageService | None = None


def get_storage_service() -> StorageService:
    global _storage
    if _storage is None:
        _storage = StorageService(get_settings())
    return _storage
