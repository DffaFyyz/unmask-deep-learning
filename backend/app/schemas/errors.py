from pydantic import BaseModel, JsonValue


class ErrorInfo(BaseModel):
    code: str
    message: str
    details: dict[str, JsonValue] | None = None


class ErrorResponse(BaseModel):
    error: ErrorInfo
