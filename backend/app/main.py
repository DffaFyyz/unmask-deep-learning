from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from app.api.router import router
from app.core.config import API_PREFIX, APP_NAME, APP_VERSION, Settings, load_settings
from app.core.exceptions import register_exception_handlers
from app.core.lifespan import lifespan


def create_api(settings: Settings) -> FastAPI:
    api = FastAPI(
        title=APP_NAME,
        description="API for Unmask's still-image deepfake detection service.",
        version=APP_VERSION,
        lifespan=lifespan,
    )
    api.state.settings = settings
    api.state.inference_ready = False
    register_exception_handlers(api)
    api.include_router(router, prefix=API_PREFIX)
    return api


def create_app(settings: Settings | None = None) -> CORSMiddleware:
    """Uvicorn factory. Wrap the API so even unexpected error responses get CORS headers."""
    settings = settings if settings is not None else load_settings()
    return CORSMiddleware(
        create_api(settings),
        allow_origins=settings.allowed_origins,
    )
