from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.ml.artifacts import ArtifactError, verify_artifacts
from app.ml.inference import InferenceService, ModelUnavailable
from app.ml.preprocessing import FacePreprocessor
from app.ml.preprocessing_errors import PreprocessingError

from .config import APP_NAME, APP_VERSION, Settings
from .logging import configure_logging, logger


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    configure_logging(settings.log_level)
    app.state.inference_ready = False
    app.state.deployment_artifacts = None
    app.state.face_preprocessor = None
    app.state.inference_service = None
    try:
        artifacts = verify_artifacts(settings.artifact_dir)
    except ArtifactError as exc:
        logger.warning("Deployment artifacts unavailable: %s", exc)
    else:
        app.state.deployment_artifacts = artifacts
        try:
            app.state.face_preprocessor = FacePreprocessor.from_artifacts(
                artifacts, settings.max_image_pixels
            )
        except PreprocessingError as exc:
            logger.warning("YuNet initialization failed (%s)", exc.error.code)
        else:
            try:
                inference = InferenceService.from_artifacts(
                    artifacts, settings.inference_device
                )
                inference.warm_up()
            except ModelUnavailable as exc:
                logger.warning("Inference initialization failed: %s", exc.error.message)
            else:
                app.state.inference_service = inference
                app.state.inference_ready = True
                logger.info(
                    "YuNet and EfficientNet-B0 E3 initialized (%s)",
                    settings.inference_device,
                )
    logger.info(
        "%s %s started (environment=%s)", APP_NAME, APP_VERSION, settings.environment
    )
    try:
        yield
    finally:
        app.state.inference_ready = False
        app.state.inference_service = None
        app.state.face_preprocessor = None
        app.state.deployment_artifacts = None
        logger.info("%s stopped", APP_NAME)
