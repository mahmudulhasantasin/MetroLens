"""Application configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime settings for the MetroLens FastAPI backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    log_level: str = "INFO"
    enable_api_docs: bool | None = None

    database_url: str = ""
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_jwks_url: str = ""
    supabase_jwt_secret: str = ""
    supabase_jwt_algorithm: str = "ES256"
    supabase_jwt_issuer: str = ""
    supabase_storage_bucket: str = "report-images"

    cors_origins: str = "http://localhost:3000"
    trust_proxy_headers: bool = False
    trusted_proxy_hops: int = Field(default=1, ge=1, le=5)

    # Vision LLM (Direct Gemini API) + ONNX fallback configuration
    detection_provider: Literal["llm_with_onnx_fallback", "llm", "onnx"] = "llm_with_onnx_fallback"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_api_base_url: str = "https://generativelanguage.googleapis.com/v1beta"
    gemini_timeout_seconds: int = Field(default=25, ge=5, le=90)

    model_path: str = "./models/pothole_yolov8s.onnx"
    model_name: str = "yolov8s-pothole"
    model_version: str = "peterhdd/pothole-detection-yolov8@best.onnx"
    target_class_id: int = 0
    confidence_threshold: float = Field(default=0.40, ge=0.05, le=0.95)
    nms_iou_threshold: float = Field(default=0.45, ge=0.1, le=0.95)

    max_upload_size_mb: int = Field(default=5, ge=1, le=20)
    inference_timeout_seconds: int = Field(default=30, ge=5, le=120)
    inference_max_concurrency: int = Field(default=1, ge=1, le=4)
    ort_intra_op_threads: int = Field(default=1, ge=1, le=8)

    @property
    def docs_enabled(self) -> bool:
        if self.enable_api_docs is not None:
            return self.enable_api_docs
        return self.app_env.strip().lower() != "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def resolved_jwks_url(self) -> str:
        if self.supabase_jwks_url.strip():
            return self.supabase_jwks_url.strip()
        if self.supabase_url.strip():
            return f"{self.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
        return ""

    @property
    def resolved_jwt_issuer(self) -> str:
        if self.supabase_jwt_issuer.strip():
            return self.supabase_jwt_issuer.strip().rstrip("/")
        if self.supabase_url.strip():
            return f"{self.supabase_url.rstrip('/')}/auth/v1"
        jwks = self.resolved_jwks_url
        suffix = "/.well-known/jwks.json"
        if jwks.endswith(suffix):
            return jwks[: -len(suffix)]
        return ""

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def resolved_model_path(self) -> Path:
        p = Path(self.model_path)
        if not p.is_absolute():
            p = Path(__file__).resolve().parents[2] / p
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()
