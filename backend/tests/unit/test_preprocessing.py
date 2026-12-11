from io import BytesIO
from typing import cast

import cv2
import numpy as np
import pytest
from numpy.typing import NDArray
from PIL import Image, JpegImagePlugin

from app.ml.face_detector import DetectedFace, Rect, YuNetDetector
from app.ml.image_decode import decode_image
from app.ml.preprocessing import (
    FacePreprocessor,
    Padding,
    crop_geometry,
    normalize_rgb,
    resize_crop,
)
from app.ml.preprocessing_errors import PreprocessingError
from app.ml.scientific_config import DeploymentConfig


class FakeYuNet:
    def __init__(self, rows: NDArray[np.float32] | None) -> None:
        self.rows = rows
        self.sizes: list[tuple[int, ...]] = []
        self.first_pixels: list[list[int]] = []

    def setInputSize(self, input_size: cv2.typing.Size) -> None:
        self.sizes.append(tuple(input_size))

    def detect(
        self, image: cv2.typing.MatLike
    ) -> tuple[int, cv2.typing.MatLike | None]:
        assert (image.shape[1], image.shape[0]) == self.sizes[-1]
        self.first_pixels.append(cast(list[int], image[0, 0].tolist()))
        return 1, self.rows


def test_detector_reuses_engine_and_maps_nominal_scale(
    scientific_config: DeploymentConfig,
) -> None:
    rows = np.array(
        [[70, 21, 56, 35, 80, 29, 113, 30, 94, 44, 84, 51, 108, 52, 0.8]],
        dtype=np.float32,
    )
    engine = FakeYuNet(rows)
    detector = YuNetDetector(engine, scientific_config.face_preprocessing)
    source = np.zeros((333, 1001, 3), dtype=np.uint8)
    source[:] = (9, 30, 90)
    (face,) = detector.detect(source)
    (second,) = detector.detect(source[:100, :200])
    assert engine.sizes == [(640, 213), (200, 100)]
    assert engine.first_pixels == [[90, 30, 9], [90, 30, 9]]
    assert (face.box.x, face.box.y, face.box.width, face.box.height) == pytest.approx(
        (109.484375, 32.8453125, 87.5875, 54.7421875)
    )
    assert face.confidence == pytest.approx(0.8)
    assert face.landmarks[0] == pytest.approx((125.125, 45.3578125))
    assert second.box == Rect(70.0, 21.0, 56.0, 35.0)
    engine.rows = None
    assert detector.detect(source) == ()


@pytest.mark.parametrize(
    ("index", "value"),
    [(0, float("nan")), (0, 200), (2, 0), (8, float("inf")), (14, 1.1)],
)
def test_rejects_invalid_detection(
    scientific_config: DeploymentConfig, index: int, value: float
) -> None:
    rows = np.array([[10, 10, 30, 30] + [20] * 10 + [0.95]], dtype=np.float32)
    rows[0, index] = value
    detector = YuNetDetector(FakeYuNet(rows), scientific_config.face_preprocessing)
    with pytest.raises(PreprocessingError) as exc:
        detector.detect(np.zeros((100, 100, 3), dtype=np.uint8))
    assert exc.value.error.code == "PREPROCESSING_FAILED"


@pytest.mark.parametrize(
    ("source", "box", "intended", "clipped", "padding"),
    [
        (
            (20, 16),
            Rect(6.0, 5.0, 8.0, 6.0),
            Rect(4, 2, 12, 12),
            Rect(4, 2, 12, 12),
            Padding(0, 0, 0, 0),
        ),
        (
            (20, 16),
            Rect(1.0, 6.0, 5.0, 2.0),
            Rect(0, 3, 8, 8),
            Rect(0, 3, 8, 8),
            Padding(0, 0, 0, 0),
        ),
        (
            (6, 10),
            Rect(-1.0, 0.0, 4.0, 4.0),
            Rect(-2, -1, 6, 6),
            Rect(0, 0, 4, 5),
            Padding(2, 1, 0, 0),
        ),
        (
            (10, 6),
            Rect(7.0, 3.0, 4.0, 4.0),
            Rect(6, 2, 6, 6),
            Rect(6, 2, 4, 4),
            Padding(0, 0, 2, 2),
        ),
        (
            (4, 4),
            Rect(0.0, 0.0, 4.0, 4.0),
            Rect(-1, -1, 6, 6),
            Rect(0, 0, 4, 4),
            Padding(1, 1, 1, 1),
        ),
    ],
)
def test_crop_rounding_and_boundaries(
    source: tuple[int, int],
    box: Rect[float],
    intended: Rect[int],
    clipped: Rect[int],
    padding: Padding,
) -> None:
    geometry = crop_geometry(box, *source, margin=0.25)
    assert geometry.intended == intended
    assert geometry.clipped == clipped
    assert geometry.padding == padding


def test_replicates_each_border_before_resize() -> None:
    gray = np.arange(16, dtype=np.uint8).reshape(4, 4)
    rgb = np.repeat(gray[:, :, None], 3, axis=2)
    geometry = crop_geometry(Rect(0.0, 0.0, 4.0, 4.0), 4, 4, margin=0.25)
    output = resize_crop(rgb, geometry, target_px=6)
    np.testing.assert_array_equal(
        output[:, :, 0], gray[[0, 0, 1, 2, 3, 3]][:, [0, 0, 1, 2, 3, 3]]
    )


class FixedFaces:
    def __init__(self, count: int) -> None:
        self.faces = (DetectedFace(Rect(2.0, 1.0, 12.0, 10.0), 0.9, ()),) * count

    def detect(self, rgb: NDArray[np.uint8]) -> tuple[DetectedFace, ...]:
        return self.faces


def color_fixture() -> bytes:
    rgb = np.arange(20 * 18 * 3, dtype=np.uint8).reshape(18, 20, 3)
    with BytesIO() as buffer:
        Image.fromarray(rgb).save(buffer, format="PNG")
        return buffer.getvalue()


@pytest.mark.parametrize(
    ("count", "code"), [(0, "NO_FACE_DETECTED"), (2, "MULTIPLE_FACES_DETECTED")]
)
def test_single_face_policy(
    scientific_config: DeploymentConfig, count: int, code: str
) -> None:
    service = FacePreprocessor(FixedFaces(count), scientific_config, max_pixels=360)
    with pytest.raises(PreprocessingError) as exc:
        service.process(color_fixture())
    assert exc.value.error.code == code
    assert exc.value.status_code == 422


def test_prepares_and_normalizes_the_decoded_jpeg(
    scientific_config: DeploymentConfig,
) -> None:
    service = FacePreprocessor(FixedFaces(1), scientific_config, max_pixels=360)
    data = color_fixture()
    result = service.process(data)
    assert (result.source_width, result.source_height, result.source_format) == (
        20,
        18,
        "PNG",
    )
    assert result.face_count == 1 and result.crop.padding == Padding(1, 3, 0, 0)
    with Image.open(BytesIO(result.prepared_jpeg)) as output:
        assert (output.format, output.mode, output.size) == ("JPEG", "RGB", (224, 224))
        assert JpegImagePlugin.get_sampling(output) == 0
        np.testing.assert_array_equal(result.prepared_rgb, np.asarray(output))
    resized = resize_crop(decode_image(data, 360).rgb, result.crop, target_px=224)
    assert not np.array_equal(result.prepared_rgb, resized)
    with BytesIO() as expected:
        Image.fromarray(resized).save(
            expected, format="JPEG", quality=92, subsampling=0
        )
        assert result.prepared_jpeg == expected.getvalue()
    np.testing.assert_array_equal(
        result.model_input, normalize_rgb(result.prepared_rgb, scientific_config.input)
    )


def test_normalizes_known_rgb_channels_as_contiguous_float32(
    scientific_config: DeploymentConfig,
) -> None:
    rgb = np.empty((224, 224, 3), dtype=np.uint8)
    rgb[:] = (255, 128, 0)
    tensor = normalize_rgb(rgb, scientific_config.input)
    assert tensor.shape == (1, 3, 224, 224) and tensor.dtype == np.float32
    assert tensor.flags.c_contiguous and np.isfinite(tensor).all()
    np.testing.assert_allclose(
        tensor[0, :, 123, 45], [2.2489083, 0.2051822, -1.8044444], atol=1e-6
    )
