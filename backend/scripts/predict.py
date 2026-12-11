"""Verify the local inference runtime or run it on a still image."""

import argparse
import json
from dataclasses import asdict
from pathlib import Path
from time import perf_counter

from app.core.application_error import ApplicationError
from app.core.config import load_settings
from app.ml.artifacts import ArtifactError, verify_artifacts
from app.ml.image_decode import MAX_IMAGE_BYTES
from app.ml.inference import InferenceService
from app.ml.preprocessing import FacePreprocessor


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", nargs="?", type=Path)
    parser.add_argument(
        "--verify-only",
        action="store_true",
        help="Check both models and the E3 warm-up without processing any photograph",
    )
    args = parser.parse_args()
    if args.verify_only == (args.image is not None):
        parser.error("Pass an image path or --verify-only.")

    try:
        settings = load_settings()
        artifacts = verify_artifacts(settings.artifact_dir)
        preprocessor = FacePreprocessor.from_artifacts(
            artifacts, settings.max_image_pixels
        )
        inference = InferenceService.from_artifacts(
            artifacts, settings.inference_device
        )
        inference.warm_up()
        if args.verify_only:
            print(
                f"Verified YuNet and {artifacts.config.architecture} {artifacts.config.experiment} "
                f"on {settings.inference_device}; E3 warm-up passed."
            )
            return
        with args.image.open("rb") as stream:
            data = stream.read(MAX_IMAGE_BYTES + 1)
        started = perf_counter()
        face = preprocessor.process(data)
        prediction = inference.predict(face.model_input)
        total_ms = (perf_counter() - started) * 1000
    except ApplicationError as exc:
        parser.exit(1, f"{exc.error.code}: {exc.error.message}\n")
    except (ArtifactError, OSError, RuntimeError) as exc:
        parser.exit(1, f"{exc}\n")

    height, width, _ = face.prepared_rgb.shape
    print(
        json.dumps(
            {
                "source": {
                    "width": face.source_width,
                    "height": face.source_height,
                    "format": face.source_format,
                },
                "face": {
                    "count": face.face_count,
                    "box": asdict(face.face.box),
                    "detection_confidence": face.face.confidence,
                },
                "prepared": {"width": width, "height": height, "format": "JPEG"},
                "prediction": asdict(prediction),
                "preprocessing_ms": face.timings.total_ms,
                "total_ms": total_ms,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
