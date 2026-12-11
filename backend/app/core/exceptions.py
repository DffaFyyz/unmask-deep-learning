from collections.abc import Mapping
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.utils import is_body_allowed_for_status_code
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse, Response

from app.schemas.errors import ErrorInfo, ErrorResponse

from .application_error import ApplicationError as ApplicationError
from .logging import logger

INTERNAL_ERROR_MESSAGE = "An unexpected error occurred."


def error_response(
    status_code: int, error: ErrorInfo, headers: Mapping[str, str] | None = None
) -> Response:
    if not is_body_allowed_for_status_code(status_code):
        return Response(status_code=status_code, headers=headers)
    body = ErrorResponse(error=error)
    return JSONResponse(
        body.model_dump(mode="json"), status_code=status_code, headers=headers
    )


async def handle_application_error(
    _request: Request, exc: ApplicationError
) -> Response:
    return error_response(exc.status_code, exc.error)


async def handle_validation_error(
    _request: Request, _exc: RequestValidationError
) -> Response:
    return error_response(
        422,
        ErrorInfo(code="VALIDATION_ERROR", message="The request failed validation."),
    )


async def handle_http_error(_request: Request, exc: HTTPException) -> Response:
    try:
        message = HTTPStatus(exc.status_code).phrase
    except ValueError:
        message = "The request could not be completed."
    return error_response(
        exc.status_code,
        ErrorInfo(code=f"HTTP_{exc.status_code}", message=message),
        exc.headers,
    )


async def handle_unexpected_error(_request: Request, exc: Exception) -> Response:
    logger.error("Unhandled request exception", exc_info=exc)
    return error_response(
        500, ErrorInfo(code="INTERNAL_ERROR", message=INTERNAL_ERROR_MESSAGE)
    )


def register_exception_handlers(app: FastAPI) -> None:
    app.exception_handler(ApplicationError)(handle_application_error)
    app.exception_handler(RequestValidationError)(handle_validation_error)
    app.exception_handler(HTTPException)(handle_http_error)
    app.exception_handler(Exception)(handle_unexpected_error)
