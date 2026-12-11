from io import BytesIO

import numpy as np
import pytest
from PIL import Image

from app.ml.image_decode import MAX_IMAGE_BYTES, decode_image
from app.ml.preprocessing_errors import PreprocessingError


def encode(image: Image.Image, image_format: str, **kwargs: object) -> bytes:
    with BytesIO() as buffer:
        image.save(buffer, format=image_format, **kwargs)
        return buffer.getvalue()


@pytest.mark.parametrize("image_format", ["JPEG", "PNG", "WEBP"])
def test_decodes_still_images(image_format: str) -> None:
    source = Image.new("RGB", (9, 7), (20, 90, 170))
    decoded = decode_image(encode(source, image_format), max_pixels=63)
    assert decoded.format == image_format
    assert decoded.rgb.shape == (7, 9, 3)
    np.testing.assert_allclose(decoded.rgb[0, 0], (20, 90, 170), atol=4)


def test_lossless_webp_with_exif() -> None:
    image = Image.new("RGB", (9, 7), (10, 20, 150))
    exif = image.getexif()
    exif[274] = 8
    data = encode(image, "WEBP", lossless=True, exif=exif)
    result = decode_image(data, max_pixels=63)
    assert result.rgb.shape == (9, 7, 3)
    np.testing.assert_array_equal(result.rgb[0, 0], [10, 20, 150])


@pytest.mark.parametrize("image_format", ["JPEG", "PNG", "WEBP"])
def test_rejects_truncated_images_and_excessive_pixel_counts(image_format: str) -> None:
    data = encode(Image.new("RGB", (11, 8)), image_format)
    with pytest.raises(PreprocessingError) as exc:
        decode_image(data[:-2], max_pixels=88)
    assert exc.value.error.code == "INVALID_IMAGE"
    with pytest.raises(PreprocessingError) as exc:
        decode_image(data, max_pixels=87)
    assert exc.value.error.code == "IMAGE_DIMENSIONS_EXCEEDED"


def test_rejects_bad_png_crc() -> None:
    data = bytearray(encode(Image.new("RGB", (11, 8)), "PNG"))
    start = data.index(b"IDAT")
    data[start + 4] ^= 1
    with pytest.raises(PreprocessingError) as exc:
        decode_image(bytes(data), max_pixels=88)
    assert exc.value.error.code == "INVALID_IMAGE"


def test_compressed_size_limit_and_unrecognized_content() -> None:
    with pytest.raises(PreprocessingError) as exc:
        decode_image(bytes(MAX_IMAGE_BYTES + 1), max_pixels=1)
    assert exc.value.status_code == 413
    assert exc.value.error.code == "FILE_TOO_LARGE"
    with pytest.raises(PreprocessingError) as exc:
        decode_image(bytes(MAX_IMAGE_BYTES), max_pixels=1)
    assert exc.value.error.code == "UNSUPPORTED_FORMAT"
    with pytest.raises(PreprocessingError) as exc:
        decode_image(b"", max_pixels=1)
    assert exc.value.error.code == "INVALID_IMAGE"


@pytest.mark.parametrize(
    ("orientation", "expected"),
    [
        (2, [[3, 2, 1], [6, 5, 4]]),
        (3, [[6, 5, 4], [3, 2, 1]]),
        (4, [[4, 5, 6], [1, 2, 3]]),
        (5, [[1, 4], [2, 5], [3, 6]]),
        (6, [[4, 1], [5, 2], [6, 3]]),
        (7, [[6, 3], [5, 2], [4, 1]]),
        (8, [[3, 6], [2, 5], [1, 4]]),
    ],
)
def test_exif_rotations_and_reflections(
    orientation: int, expected: list[list[int]]
) -> None:
    source = Image.fromarray(np.array([[1, 2, 3], [4, 5, 6]], dtype=np.uint8))
    exif = source.getexif()
    exif[274] = orientation
    decoded = decode_image(encode(source, "PNG", exif=exif), max_pixels=6)
    np.testing.assert_array_equal(
        decoded.rgb, np.repeat(np.array(expected)[:, :, None], 3, axis=2)
    )


def test_alpha_is_dropped_without_compositing() -> None:
    data = encode(Image.new("RGBA", (1, 1), (25, 100, 190, 0)), "PNG")
    assert decode_image(data, max_pixels=1).rgb.tolist() == [[[25, 100, 190]]]


@pytest.mark.parametrize("image_format", ["GIF", "PNG", "WEBP", "MPO"])
def test_rejects_animated_content(image_format: str) -> None:
    frame = Image.new("RGB", (8, 8), "red")
    data = encode(
        frame,
        image_format,
        save_all=True,
        append_images=[Image.new("RGB", (8, 8), "blue")],
    )
    with pytest.raises(PreprocessingError) as exc:
        decode_image(data, max_pixels=64)
    assert exc.value.error.code == "UNSUPPORTED_FORMAT"
