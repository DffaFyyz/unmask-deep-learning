from typing import Literal

from app.core.application_error import ApplicationError

type ErrorCode = Literal[
    "INVALID_IMAGE",
    "UNSUPPORTED_FORMAT",
    "FILE_TOO_LARGE",
    "IMAGE_DIMENSIONS_EXCEEDED",
    "NO_FACE_DETECTED",
    "MULTIPLE_FACES_DETECTED",
    "MODEL_UNAVAILABLE",
    "PREPROCESSING_FAILED",
]

ERRORS: dict[ErrorCode, tuple[int, str]] = {
    "INVALID_IMAGE": (422, "The image could not be decoded."),
    "UNSUPPORTED_FORMAT": (415, "Use a single-frame JPEG, PNG, or WebP image."),
    "FILE_TOO_LARGE": (413, "The image exceeds 10 MB."),
    "IMAGE_DIMENSIONS_EXCEEDED": (
        413,
        "The image or expanded crop exceeds the pixel limit.",
    ),
    "NO_FACE_DETECTED": (422, "No face was detected."),
    "MULTIPLE_FACES_DETECTED": (422, "More than one face was detected."),
    "MODEL_UNAVAILABLE": (503, "Face detection is unavailable."),
    "PREPROCESSING_FAILED": (500, "Face preprocessing could not be completed."),
}


class PreprocessingError(ApplicationError):
    def __init__(self, code: ErrorCode) -> None:
        status, message = ERRORS[code]
        super().__init__(status, code, message)
