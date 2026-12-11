from fastapi import APIRouter, Request

from app.core.config import APP_NAME, APP_VERSION, Settings
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", summary="Check application health")
async def health(request: Request) -> HealthResponse:
    """A successful response confirms the API is live. Check inference_ready separately."""
    settings: Settings = request.app.state.settings
    return HealthResponse(
        name=APP_NAME,
        version=APP_VERSION,
        environment=settings.environment,
        inference_ready=request.app.state.inference_ready,
    )
