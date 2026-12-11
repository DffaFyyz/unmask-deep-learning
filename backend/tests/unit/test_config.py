from pathlib import Path

import pytest
from pydantic import ValidationError

from app.core.config import Settings, load_settings


def test_development_defaults() -> None:
    settings = Settings()
    assert settings.environment == "development"
    assert settings.log_level == "INFO"
    assert settings.allowed_origins == (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    )


def test_process_environment_overrides_dotenv(monkeypatch: pytest.MonkeyPatch) -> None:
    Path(".env").write_text(
        "UNMASK_ENVIRONMENT=production\n"
        'UNMASK_CORS_ORIGINS=["https://unmask.example"]\n'
        "UNMASK_LOG_LEVEL=WARNING\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("UNMASK_LOG_LEVEL", "ERROR")
    settings = load_settings()
    assert settings.environment == "production"
    assert settings.log_level == "ERROR"
    assert settings.allowed_origins == ("https://unmask.example",)


def test_explicit_empty_list_disables_development_cors(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("UNMASK_CORS_ORIGINS", "[]")
    assert Settings().allowed_origins == ()


@pytest.mark.parametrize(
    "origin",
    [
        "*",
        "https://*.example",
        "https://unmask.example/path",
        "https://unmask.example/",
        "https://user:secret@unmask.example",
        "https://unmask.example?query",
        "https://unmask.example:99999",
    ],
)
def test_rejects_invalid_or_wildcard_origins(origin: str) -> None:
    with pytest.raises(ValidationError, match="exact HTTP"):
        Settings(environment="production", cors_origins=(origin,))


@pytest.mark.parametrize(
    ("name", "value", "message"),
    [
        ("UNMASK_ENVIRONMENT", "unrecognized-value", "ENVIRONMENT"),
        ("UNMASK_LOG_LEVEL", "unrecognized-value", "LOG_LEVEL"),
        ("UNMASK_CORS_ORIGINS", "unrecognized-value", "CORS_ORIGINS.*JSON array"),
    ],
)
def test_invalid_environment_fails_with_logged_reason(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    name: str,
    value: str,
    message: str,
) -> None:
    monkeypatch.setenv(name, value)
    with pytest.raises(RuntimeError, match=message) as error:
        load_settings()
    assert value not in str(error.value)
    assert str(error.value) in caplog.text
