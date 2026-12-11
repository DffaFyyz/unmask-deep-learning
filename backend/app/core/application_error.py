from pydantic import JsonValue

from app.schemas.errors import ErrorInfo


class ApplicationError(Exception):
    """An application failure with an explicitly public message and optional details."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        *,
        details: dict[str, JsonValue] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error = ErrorInfo(code=code, message=message, details=details)
