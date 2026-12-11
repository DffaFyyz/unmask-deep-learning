"""Run the real local face preprocessor and report geometry without printing pixels."""

import argparse
import json
from dataclasses import asdict
from pathlib import Path

from app.core.config import load_settings
from app.ml.artifacts import ArtifactError, verify_artifacts
from app.ml.image_decode import MAX_IMAGE_BYTES
from app.ml.preprocessing import FacePreprocessor
from app.ml.preprocessing_errors import PreprocessingError


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", type=Path)
    parser.add_argument(
        "--output", type=Path, help="Optionally write the prepared JPEG to a new file"
    )
    args = parser.parse_args()

    try:
        settings = load_settings()
        artifacts = verify_artifacts(settings.artifact_dir)
        preprocessor = FacePreprocessor.from_artifacts(
            artifacts, settings.max_image_pixels
        )
        with args.image.open("rb") as stream:
            result = preprocessor.process(stream.read(MAX_IMAGE_BYTES + 1))
        if args.output is not None:
            with args.output.open("xb") as stream:
                stream.write(result.prepared_jpeg)
    except PreprocessingError as exc:
        parser.exit(1, f"{exc.error.code}: {exc.error.message}\n")
    except (ArtifactError, OSError, RuntimeError) as exc:
        parser.exit(1, f"{exc}\n")

    height, width, _ = result.prepared_rgb.shape
    print(
        json.dumps(
            {
                "source": {
                    "width": result.source_width,
                    "height": result.source_height,
                    "format": result.source_format,
                },
                "face_count": result.face_count,
                "face": {
                    "box": asdict(result.face.box),
                    "confidence": result.face.confidence,
                },
                "crop": asdict(result.crop),
                "prepared": {"width": width, "height": height, "format": "JPEG"},
                "model_input": {
                    "shape": result.model_input.shape,
                    "dtype": str(result.model_input.dtype),
                },
                "timing_ms": asdict(result.timings),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
