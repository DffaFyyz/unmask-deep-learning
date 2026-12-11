from dataclasses import dataclass
from io import BytesIO
from struct import error as StructError
from typing import Literal

import numpy as np
from numpy.typing import NDArray
from PIL import Image, ImageOps, PngImagePlugin

from .preprocessing_errors import PreprocessingError

MAX_IMAGE_BYTES = 10_000_000
DEFAULT_MAX_IMAGE_PIXELS = 20_000_000
type ImageFormat = Literal["JPEG", "PNG", "WEBP"]
type RGBArray = NDArray[np.uint8]


@dataclass(frozen=True)
class DecodedImage:
    format: ImageFormat
    rgb: RGBArray


def _check_dimensions(width: int, height: int, max_pixels: int) -> None:
    if width <= 0 or height <= 0:
        raise PreprocessingError("INVALID_IMAGE")
    if width * height > max_pixels:
        raise PreprocessingError("IMAGE_DIMENSIONS_EXCEEDED")


def _check_webp(data: bytes, max_pixels: int) -> None:
    """Bound the canvas before Pillow creates libwebp's decoder."""
    end = int.from_bytes(data[4:8], "little") + 8
    if end != len(data):
        raise PreprocessingError("INVALID_IMAGE")
    offset = 12
    has_image = False
    while offset + 8 <= end:
        kind = data[offset : offset + 4]
        size = int.from_bytes(data[offset + 4 : offset + 8], "little")
        start = offset + 8
        offset = start + size + (size % 2)
        if offset > end:
            raise PreprocessingError("INVALID_IMAGE")
        if kind in (b"ANIM", b"ANMF"):
            raise PreprocessingError("UNSUPPORTED_FORMAT")
        if kind == b"VP8X":
            if size != 10:
                raise PreprocessingError("INVALID_IMAGE")
            if data[start] & 0x02:
                raise PreprocessingError("UNSUPPORTED_FORMAT")
            width = 1 + int.from_bytes(data[start + 4 : start + 7], "little")
            height = 1 + int.from_bytes(data[start + 7 : start + 10], "little")
            _check_dimensions(width, height, max_pixels)
        elif kind == b"VP8L":
            if size < 5 or data[start] != 0x2F:
                raise PreprocessingError("INVALID_IMAGE")
            dimensions = int.from_bytes(data[start + 1 : start + 5], "little")
            _check_dimensions(
                (dimensions & 0x3FFF) + 1, ((dimensions >> 14) & 0x3FFF) + 1, max_pixels
            )
            has_image = True
        elif kind == b"VP8 ":
            if size < 10 or data[start + 3 : start + 6] != b"\x9d\x01\x2a":
                raise PreprocessingError("INVALID_IMAGE")
            width = int.from_bytes(data[start + 6 : start + 8], "little") & 0x3FFF
            height = int.from_bytes(data[start + 8 : start + 10], "little") & 0x3FFF
            _check_dimensions(width, height, max_pixels)
            has_image = True
    if offset != end or not has_image:
        raise PreprocessingError("INVALID_IMAGE")


def decode_image(data: bytes, max_pixels: int) -> DecodedImage:
    if not data:
        raise PreprocessingError("INVALID_IMAGE")
    if len(data) > MAX_IMAGE_BYTES:
        raise PreprocessingError("FILE_TOO_LARGE")
    if data.startswith(b"\xff\xd8\xff"):
        image_format: ImageFormat = "JPEG"
    elif data.startswith(b"\x89PNG\r\n\x1a\n"):
        image_format = "PNG"
        if not data.endswith(b"\0\0\0\0IEND\xaeB`\x82"):
            raise PreprocessingError("INVALID_IMAGE")
    elif data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        image_format = "WEBP"
        _check_webp(data, max_pixels)
    else:
        raise PreprocessingError("UNSUPPORTED_FORMAT")

    try:
        with Image.open(BytesIO(data), formats=[image_format]) as image:
            _check_dimensions(*image.size, max_pixels)
            if image.format != image_format or getattr(image, "n_frames", 1) != 1:
                raise PreprocessingError("UNSUPPORTED_FORMAT")
            if isinstance(image, PngImagePlugin.PngImageFile):
                if image.get_format_mimetype() == "image/apng":
                    raise PreprocessingError("UNSUPPORTED_FORMAT")
                # Check PNG chunk integrity as well as decoding all pixels.
                image.verify()
            else:
                return DecodedImage(image_format, _upright_rgb(image))
        with Image.open(BytesIO(data), formats=["PNG"]) as image:
            return DecodedImage(image_format, _upright_rgb(image))
    except Image.DecompressionBombError:
        raise PreprocessingError("IMAGE_DIMENSIONS_EXCEEDED") from None
    except (OSError, SyntaxError, ValueError, OverflowError, StructError):
        raise PreprocessingError("INVALID_IMAGE") from None


def _upright_rgb(image: Image.Image) -> RGBArray:
    image.load()
    # As in research, conversion drops alpha rather than compositing a background.
    return np.array(ImageOps.exif_transpose(image).convert("RGB"), dtype=np.uint8)
