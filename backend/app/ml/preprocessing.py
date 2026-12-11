from dataclasses import dataclass
from io import BytesIO
from time import perf_counter
from typing import cast

import cv2
import numpy as np
from numpy.typing import NDArray
from PIL import Image

from .artifacts import VerifiedArtifacts
from .face_detector import DetectedFace, FaceDetector, Rect, YuNetDetector
from .image_decode import ImageFormat, RGBArray, decode_image
from .preprocessing_errors import PreprocessingError
from .scientific_config import DeploymentConfig, FacePreprocessing, ModelInput


@dataclass(frozen=True)
class Padding:
    left: int
    top: int
    right: int
    bottom: int


@dataclass(frozen=True)
class CropGeometry:
    intended: Rect[int]
    clipped: Rect[int]
    padding: Padding


@dataclass(frozen=True)
class PreprocessingTimings:
    decode_ms: float
    detection_ms: float
    crop_ms: float
    preparation_ms: float
    total_ms: float


@dataclass(frozen=True)
class PreprocessedFace:
    source_width: int
    source_height: int
    source_format: ImageFormat
    face_count: int
    face: DetectedFace
    crop: CropGeometry
    prepared_jpeg: bytes
    prepared_rgb: RGBArray
    model_input: NDArray[np.float32]
    timings: PreprocessingTimings


def crop_geometry(
    box: Rect[float], width: int, height: int, margin: float
) -> CropGeometry:
    # The notebook keeps YuNet's float32 scalars through the center and margin arithmetic.
    x, y, fw, fh = map(np.float32, (box.x, box.y, box.width, box.height))
    if not np.isfinite((x, y, fw, fh)).all() or fw <= 0 or fh <= 0:
        raise PreprocessingError("PREPROCESSING_FAILED")
    expanded = max(fw, fh) * (1 + 2 * margin)
    if not np.isfinite(expanded):
        raise PreprocessingError("PREPROCESSING_FAILED")
    side = max(1, round(expanded))
    x1, y1 = round(x + fw / 2 - side / 2), round(y + fh / 2 - side / 2)
    x2, y2 = x1 + side, y1 + side
    cx1, cy1 = max(0, x1), max(0, y1)
    cx2, cy2 = min(width, x2), min(height, y2)
    if cx2 <= cx1 or cy2 <= cy1:
        raise PreprocessingError("PREPROCESSING_FAILED")
    return CropGeometry(
        intended=Rect(x1, y1, side, side),
        clipped=Rect(cx1, cy1, cx2 - cx1, cy2 - cy1),
        padding=Padding(cx1 - x1, cy1 - y1, x2 - cx2, y2 - cy2),
    )


def resize_crop(rgb: RGBArray, geometry: CropGeometry, target_px: int) -> RGBArray:
    x, y, w, h = (
        geometry.clipped.x,
        geometry.clipped.y,
        geometry.clipped.width,
        geometry.clipped.height,
    )
    crop = rgb[y : y + h, x : x + w]
    pad = geometry.padding
    if pad.left or pad.top or pad.right or pad.bottom:
        crop = cast(
            RGBArray,
            cv2.copyMakeBorder(
                crop, pad.top, pad.bottom, pad.left, pad.right, cv2.BORDER_REPLICATE
            ),
        )
    interpolation = (
        cv2.INTER_AREA if geometry.intended.width > target_px else cv2.INTER_CUBIC
    )
    return cast(
        RGBArray, cv2.resize(crop, (target_px, target_px), interpolation=interpolation)
    )


def prepare_jpeg(rgb: RGBArray, config: FacePreprocessing) -> tuple[bytes, RGBArray]:
    with Image.fromarray(rgb) as image, BytesIO() as buffer:
        image.save(
            buffer,
            format="JPEG",
            quality=config.prepared_jpeg.quality,
            subsampling=config.prepared_jpeg.subsampling,
        )
        payload = buffer.getvalue()
        buffer.seek(0)
        with Image.open(buffer, formats=["JPEG"]) as reopened:
            return payload, np.array(reopened.convert("RGB"), dtype=np.uint8)


def normalize_rgb(rgb: RGBArray, config: ModelInput) -> NDArray[np.float32]:
    channels, height, width = config.shape_chw
    if rgb.shape != (height, width, channels) or rgb.dtype != np.uint8:
        raise PreprocessingError("PREPROCESSING_FAILED")
    chw = np.ascontiguousarray(rgb.transpose(2, 0, 1), dtype=np.float32)
    chw /= np.float32(255)
    chw -= np.asarray(config.normalization.mean, dtype=np.float32)[:, None, None]
    chw /= np.asarray(config.normalization.std, dtype=np.float32)[:, None, None]
    if not np.isfinite(chw).all():
        raise PreprocessingError("PREPROCESSING_FAILED")
    return chw[None, ...]


class FacePreprocessor:
    def __init__(
        self, detector: FaceDetector, config: DeploymentConfig, max_pixels: int
    ) -> None:
        self._detector = detector
        self._config = config
        self._max_pixels = max_pixels

    @classmethod
    def from_artifacts(
        cls, artifacts: VerifiedArtifacts, max_pixels: int
    ) -> "FacePreprocessor":
        return cls(
            YuNetDetector.from_artifacts(artifacts), artifacts.config, max_pixels
        )

    def process(self, data: bytes) -> PreprocessedFace:
        started = perf_counter()
        decoded = decode_image(data, self._max_pixels)
        decoded_at = perf_counter()
        faces = self._detector.detect(decoded.rgb)
        detected_at = perf_counter()
        if not faces:
            raise PreprocessingError("NO_FACE_DETECTED")
        if len(faces) != 1:
            raise PreprocessingError("MULTIPLE_FACES_DETECTED")

        face = faces[0]
        height, width = decoded.rgb.shape[:2]
        config = self._config.face_preprocessing
        geometry = crop_geometry(face.box, width, height, config.margin)
        if geometry.intended.width**2 > self._max_pixels:
            raise PreprocessingError("IMAGE_DIMENSIONS_EXCEEDED")
        try:
            crop = resize_crop(decoded.rgb, geometry, config.target_px)
            cropped_at = perf_counter()
            prepared_jpeg, prepared_rgb = prepare_jpeg(crop, config)
            model_input = normalize_rgb(prepared_rgb, self._config.input)
        except (cv2.error, OSError, ValueError):
            raise PreprocessingError("PREPROCESSING_FAILED") from None
        finished = perf_counter()
        return PreprocessedFace(
            width,
            height,
            decoded.format,
            len(faces),
            face,
            geometry,
            prepared_jpeg,
            prepared_rgb,
            model_input,
            PreprocessingTimings(
                decode_ms=(decoded_at - started) * 1000,
                detection_ms=(detected_at - decoded_at) * 1000,
                crop_ms=(cropped_at - detected_at) * 1000,
                preparation_ms=(finished - cropped_at) * 1000,
                total_ms=(finished - started) * 1000,
            ),
        )
