from ipaddress import IPv6Address
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import PositiveInt, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict, SettingsError

from app.ml.artifacts import DEFAULT_ARTIFACT_DIR
from app.ml.image_decode import DEFAULT_MAX_IMAGE_PIXELS
from app.ml.inference import InferenceDevice

from .logging import logger

APP_NAME = "Unmask"
APP_VERSION = "0.1.0"
API_PREFIX = "/api/v1"
DEVELOPMENT_ORIGINS = ("http://localhost:5173", "http://127.0.0.1:5173")
type Environment = Literal["development", "test", "production"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="UNMASK_", env_file=".env", env_file_encoding="utf-8"
    )

    environment: Environment = "development"
    cors_origins: tuple[str, ...] | None = None
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    artifact_dir: Path = DEFAULT_ARTIFACT_DIR
    max_image_pixels: PositiveInt = DEFAULT_MAX_IMAGE_PIXELS
    inference_device: InferenceDevice = "cpu"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def validate_origin_list(cls, value: object) -> object:
        if value is not None and not isinstance(value, (list, tuple)):
            raise ValueError(
                "Use a JSON array of origin strings, or [] to disable CORS."
            )
        return value

    @field_validator("cors_origins")
    @classmethod
    def validate_cors_origins(
        cls, origins: tuple[str, ...] | None
    ) -> tuple[str, ...] | None:
        if origins is None:
            return None
        for origin in origins:
            try:
                url = urlsplit(origin)
                if url.scheme not in {"http", "https"} or not url.hostname:
                    raise ValueError
                host = url.hostname
                if ":" in host:
                    if "%" in host:
                        raise ValueError
                    host = f"[{IPv6Address(host).compressed}]"
                elif not all(
                    char.isascii() and (char.isalnum() or char in ".-") for char in host
                ):
                    raise ValueError
                default_port = 443 if url.scheme == "https" else 80
                port = url.port
                authority = host if port in (None, default_port) else f"{host}:{port}"
                if origin != f"{url.scheme}://{authority}":
                    raise ValueError
            except ValueError:
                raise ValueError(
                    "Use an exact HTTP(S) origin such as https://unmask.example "
                    "or http://localhost:5173, without a path, credentials, or wildcard."
                ) from None
        return origins

    @property
    def allowed_origins(self) -> tuple[str, ...]:
        if self.cors_origins is not None:
            return self.cors_origins
        return DEVELOPMENT_ORIGINS if self.environment == "development" else ()


def load_settings() -> Settings:
    try:
        return Settings()
    except ValidationError as exc:
        issues = exc.errors(
            include_input=False, include_url=False, include_context=False
        )
        reasons = "; ".join(
            f"{str(issue['loc'][0]).upper()}: {issue['msg']}" for issue in issues
        )
    except SettingsError as exc:
        reasons = str(exc)

    message = f"Invalid Unmask configuration: {reasons}"
    logger.error("%s", message)
    raise RuntimeError(message)
