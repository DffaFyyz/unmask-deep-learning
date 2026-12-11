import hashlib
from dataclasses import dataclass
from threading import Lock
from typing import Protocol

import cv2
import numpy as np

from .artifacts import VerifiedArtifacts
from .image_decode import RGBArray
from .preprocessing_errors import PreprocessingError
from .scientific_config import FacePreprocessing


@dataclass(frozen=True)
class Rect[Coordinate: (int, float)]:
    """Top-left pixel edges in the upright source, with width and height extents."""

    x: Coordinate
    y: Coordinate
    width: Coordinate
    height: Coordinate


@dataclass(frozen=True)
class DetectedFace:
    box: Rect[float]
    confidence: float
    landmarks: tuple[tuple[float, float], ...]


class FaceDetector(Protocol):
    def detect(self, rgb: RGBArray) -> tuple[DetectedFace, ...]: ...


class YuNetEngine(Protocol):
    def setInputSize(self, input_size: cv2.typing.Size) -> None: ...

    def detect(
        self, image: cv2.typing.MatLike
    ) -> tuple[int, cv2.typing.MatLike | None]: ...


class YuNetDetector:
    def __init__(self, detector: YuNetEngine, config: FacePreprocessing) -> None:
        self._detector = detector
        self._config = config
        self._lock = Lock()

    @classmethod
    def from_artifacts(cls, artifacts: VerifiedArtifacts) -> "YuNetDetector":
        config = artifacts.config.face_preprocessing
        try:
            # Read once and verify the exact bytes passed to OpenCV's ONNX buffer overload.
            model = artifacts.yunet.read_bytes()
            if hashlib.sha256(model).hexdigest() != config.sha256:
                raise PreprocessingError("MODEL_UNAVAILABLE")
            detector = cv2.FaceDetectorYN.create(
                "onnx",
                np.frombuffer(model, dtype=np.uint8),
                np.empty(0, dtype=np.uint8),
                config.initial_input_size,
                config.score_threshold,
                config.nms_threshold,
                config.top_k,
                cv2.dnn.DNN_BACKEND_OPENCV,
                cv2.dnn.DNN_TARGET_CPU,
            )
        except (OSError, cv2.error):
            raise PreprocessingError("MODEL_UNAVAILABLE") from None
        return cls(detector, config)

    def detect(self, rgb: RGBArray) -> tuple[DetectedFace, ...]:
        height, width = rgb.shape[:2]
        scale = min(1.0, self._config.max_side / max(height, width))
        size = (max(1, round(width * scale)), max(1, round(height * scale)))
        try:
            resized = cv2.resize(rgb, size, interpolation=cv2.INTER_LINEAR)
            bgr = cv2.cvtColor(resized, cv2.COLOR_RGB2BGR)
            with self._lock:
                self._detector.setInputSize(size)
                _, rows = self._detector.detect(bgr)
                if rows is not None:
                    rows = rows.copy()
        except cv2.error:
            raise PreprocessingError("PREPROCESSING_FAILED") from None
        if rows is None or rows.size == 0:
            return ()
        if rows.ndim != 2 or rows.shape[1] != 15 or not np.isfinite(rows).all():
            raise PreprocessingError("PREPROCESSING_FAILED")

        # Use the nominal scale for both axes and retain float32 arithmetic from Notebook 03.
        coords = rows[:, :14].astype(np.float32, copy=False) / np.float32(scale)
        if not np.isfinite(coords).all():
            raise PreprocessingError("PREPROCESSING_FAILED")
        faces = []
        for row, score in zip(coords, rows[:, 14], strict=True):
            x, y, fw, fh = map(float, row[:4])
            confidence = float(score)
            if (
                not 0 <= confidence <= 1
                or fw <= 0
                or fh <= 0
                or x >= width
                or y >= height
                or x + fw <= 0
                or y + fh <= 0
            ):
                raise PreprocessingError("PREPROCESSING_FAILED")
            landmarks = tuple(
                (float(lx), float(ly)) for lx, ly in row[4:].reshape(5, 2)
            )
            faces.append(DetectedFace(Rect(x, y, fw, fh), confidence, landmarks))
        return tuple(faces)
