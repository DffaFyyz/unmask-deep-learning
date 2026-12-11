import logging
from pathlib import Path
from unittest.mock import Mock, patch, sentinel

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app import main
from app.core.config import Settings
from app.core.exceptions import ApplicationError
from app.ml.artifacts import ArtifactManifest, VerifiedArtifacts, provision_artifacts
from app.ml.inference import InferenceService, ModelUnavailable
from app.ml.preprocessing import FacePreprocessor
from app.schemas.health import HealthResponse

HEALTH_URL = "/api/v1/health"
LOCAL_ORIGIN = "http://localhost:5173"


def test_startup_health_docs_and_shutdown(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO, logger="unmask")
    with TestClient(main.create_app(Settings(environment="test"))) as client:
        response = client.get(HEALTH_URL)
        assert response.status_code == 200
        assert (
            HealthResponse.model_validate(response.json()).model_dump()
            == response.json()
        )
        assert response.json() == {
            "status": "ok",
            "name": "Unmask",
            "version": "0.1.0",
            "environment": "test",
            "inference_ready": False,
        }
        schema = client.get("/openapi.json").json()
        assert schema["info"]["title"] == "Unmask"
        assert set(schema["paths"]) == {HEALTH_URL}
        health_schema = schema["paths"][HEALTH_URL]["get"]["responses"]["200"][
            "content"
        ]
        assert health_schema["application/json"]["schema"]["$ref"] == (
            "#/components/schemas/HealthResponse"
        )
        assert "Swagger UI" in client.get("/docs").text
    assert "Unmask 0.1.0 started (environment=test)" in caplog.text
    assert "Unmask stopped" in caplog.text


def test_missing_endpoint_has_structured_error() -> None:
    with TestClient(main.create_app(Settings())) as client:
        response = client.get("/api/v1/model")
    assert response.status_code == 404
    assert response.json() == {
        "error": {"code": "HTTP_404", "message": "Not Found", "details": None}
    }


@pytest.mark.parametrize("warm_up_fails", [False, True])
def test_readiness_requires_successful_warm_up(
    tmp_path: Path, research_files: tuple[Path, ArtifactManifest], warm_up_fails: bool
) -> None:
    research, _manifest = research_files
    directory = tmp_path / "bundle"
    provision_artifacts(directory, research, research / "detector.onnx")
    settings = Settings(environment="test", artifact_dir=directory)
    api = main.create_api(settings)
    inference = Mock(spec=InferenceService)
    if warm_up_fails:
        inference.warm_up.side_effect = ModelUnavailable(
            "EfficientNet-B0 warm-up failed."
        )
    with (
        patch.object(
            FacePreprocessor, "from_artifacts", return_value=sentinel.preprocessor
        ) as initialize,
        patch.object(
            InferenceService, "from_artifacts", return_value=inference
        ) as load,
    ):
        with TestClient(api) as client:
            assert isinstance(api.state.deployment_artifacts, VerifiedArtifacts)
            assert api.state.face_preprocessor is sentinel.preprocessor
            for _ in range(2):
                response = client.get(HEALTH_URL)
                assert response.status_code == 200
                assert response.json()["inference_ready"] is not warm_up_fails
            assert api.state.inference_service is (None if warm_up_fails else inference)
            initialize.assert_called_once_with(
                api.state.deployment_artifacts, settings.max_image_pixels
            )
            load.assert_called_once_with(
                api.state.deployment_artifacts, settings.inference_device
            )
            inference.warm_up.assert_called_once_with()
    assert api.state.deployment_artifacts is None
    assert api.state.face_preprocessor is None
    assert api.state.inference_service is None


@pytest.mark.parametrize("missing", [True, False])
def test_invalid_detector_never_reaches_initialization(
    tmp_path: Path, research_files: tuple[Path, ArtifactManifest], missing: bool
) -> None:
    research, _manifest = research_files
    directory = tmp_path / "bundle"
    artifacts = provision_artifacts(directory, research, research / "detector.onnx")
    if missing:
        artifacts.yunet.unlink()
    else:
        artifacts.yunet.write_bytes(b"BAD! detector")
    api = main.create_api(Settings(artifact_dir=directory))
    with (
        patch.object(FacePreprocessor, "from_artifacts") as initialize,
        patch.object(InferenceService, "from_artifacts") as load,
        TestClient(api) as client,
    ):
        assert api.state.face_preprocessor is None
        assert client.get(HEALTH_URL).json()["inference_ready"] is False
        initialize.assert_not_called()
        load.assert_not_called()


def test_invalid_onnx_keeps_api_live(
    tmp_path: Path,
    research_files: tuple[Path, ArtifactManifest],
    caplog: pytest.LogCaptureFixture,
) -> None:
    research, _manifest = research_files
    directory = tmp_path / "bundle"
    provision_artifacts(directory, research, research / "detector.onnx")
    api = main.create_api(Settings(artifact_dir=directory))
    with TestClient(api) as client:
        assert api.state.face_preprocessor is None
        response = client.get(HEALTH_URL)
        assert response.status_code == 200
        assert response.json()["inference_ready"] is False
    assert "YuNet initialization failed (MODEL_UNAVAILABLE)" in caplog.text


def test_local_cors_preflight_and_health() -> None:
    with TestClient(main.create_app(Settings())) as client:
        preflight = client.options(
            HEALTH_URL,
            headers={"Origin": LOCAL_ORIGIN, "Access-Control-Request-Method": "GET"},
        )
        response = client.get(HEALTH_URL, headers={"Origin": LOCAL_ORIGIN})
        rejected = client.options(
            HEALTH_URL,
            headers={
                "Origin": "https://other.example",
                "Access-Control-Request-Method": "GET",
            },
        )
    for allowed in (preflight, response):
        assert allowed.status_code == 200
        assert allowed.headers["access-control-allow-origin"] == LOCAL_ORIGIN
        assert "access-control-allow-credentials" not in allowed.headers
    assert rejected.status_code == 400
    assert "access-control-allow-origin" not in rejected.headers


def test_production_cors_requires_an_explicit_origin() -> None:
    origin = "https://unmask.example"
    settings = Settings(environment="production")
    explicit_settings = Settings(environment="production", cors_origins=(origin,))
    with TestClient(main.create_app(settings)) as client:
        assert (
            "access-control-allow-origin"
            not in client.get(HEALTH_URL, headers={"Origin": LOCAL_ORIGIN}).headers
        )
    with TestClient(main.create_app(explicit_settings)) as client:
        assert (
            client.get(HEALTH_URL, headers={"Origin": origin}).headers[
                "access-control-allow-origin"
            ]
            == origin
        )


@pytest.fixture
def error_api(monkeypatch: pytest.MonkeyPatch) -> None:
    create_api = main.create_api

    def with_error_routes(settings: Settings) -> FastAPI:
        api = create_api(settings)

        @api.get("/application-error")
        async def application_error() -> None:
            raise ApplicationError(
                409, "TEST_CONFLICT", "A conflict occurred.", details={"id": 1}
            )

        @api.get("/validate")
        async def validate(number: int) -> int:
            return number

        @api.get("/http-error")
        async def http_error() -> None:
            raise HTTPException(
                503, "private HTTP detail", headers={"Retry-After": "10"}
            )

        @api.get("/unexpected")
        async def unexpected() -> None:
            raise RuntimeError("private exception detail")

        return api

    monkeypatch.setattr(main, "create_api", with_error_routes)


@pytest.mark.usefixtures("error_api")
def test_error_handlers_preserve_status_and_hide_internal_details(
    caplog: pytest.LogCaptureFixture,
) -> None:
    with TestClient(
        main.create_app(Settings()), raise_server_exceptions=False
    ) as client:
        known = client.get("/application-error")
        invalid = client.get("/validate", params={"number": "private submitted value"})
        http = client.get("/http-error")
        unexpected = client.get("/unexpected", headers={"Origin": LOCAL_ORIGIN})

    assert known.status_code == 409
    assert known.json() == {
        "error": {
            "code": "TEST_CONFLICT",
            "message": "A conflict occurred.",
            "details": {"id": 1},
        }
    }
    assert invalid.status_code == 422
    assert invalid.json() == {
        "error": {
            "code": "VALIDATION_ERROR",
            "message": "The request failed validation.",
            "details": None,
        }
    }
    assert http.status_code == 503
    assert http.headers["retry-after"] == "10"
    assert http.json() == {
        "error": {"code": "HTTP_503", "message": "Service Unavailable", "details": None}
    }
    assert unexpected.status_code == 500
    assert unexpected.headers["access-control-allow-origin"] == LOCAL_ORIGIN
    assert unexpected.json() == {
        "error": {
            "code": "INTERNAL_ERROR",
            "message": "An unexpected error occurred.",
            "details": None,
        }
    }
    assert any(
        record.getMessage() == "Unhandled request exception" and record.exc_info
        for record in caplog.records
    )
