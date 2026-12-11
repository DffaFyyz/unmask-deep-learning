from fastapi import APIRouter

from app.schemas.errors import ErrorResponse

from .routes.health import router as health_router

router = APIRouter(
    responses={500: {"model": ErrorResponse, "description": "Internal error"}}
)
router.include_router(health_router)
