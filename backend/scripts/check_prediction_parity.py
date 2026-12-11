"""Check E3 against Notebook 09 on a small, verified Phase A validation cohort."""

import argparse
import csv
import hashlib
import json
import tarfile
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import numpy as np
import timm
import torch
from PIL import Image
from torchvision import transforms

from app.core.config import load_settings
from app.ml.artifacts import read_verified_bytes, sha256_file, verify_artifacts
from app.ml.inference import InferenceService
from app.ml.preprocessing import normalize_rgb
from app.ml.scientific_config import DeploymentConfig

SHARD = "val-00/dff-val-000.tar"
SCORE_TOLERANCE = 0.005
CATEGORIES = ("wiki", "inpainting", "insight", "text2img")


@dataclass(frozen=True)
class Sample:
    category: str
    target: int
    reference_class: int
    reference_score: float
    member: str
    jpeg_sha256: str
    jpeg_bytes: int


def read_samples(root: Path, config: DeploymentConfig) -> list[Sample]:
    finalize = root / "dff_prepared_audit/dff_full/finalize"
    manifest_path = finalize / "prepared_balanced_manifest.csv"
    if sha256_file(manifest_path) != config.training_dataset.manifest_sha256:
        raise ValueError(
            "Retained manifest does not match the deployment configuration."
        )
    with manifest_path.open(newline="", encoding="utf-8") as stream:
        crops = {
            (row["category"], row["relative_path"]): row
            for row in csv.DictReader(stream)
            if row["split"] == "val"
            and row["status"] == "success"
            and row["selection"] == "retained"
            and f"{row['job']}/{row['shard']}" == SHARD
        }

    phase = root / "result/model-evaluation/phase_a"
    read_verified_bytes(phase / "evaluation_config.json", config.approved_config_sha256)
    marker = json.loads((phase / "evaluation_artifacts.json").read_bytes())
    if marker["status"] != "validation_ready_for_review":
        raise ValueError("Phase A has no completed validation marker.")
    predictions = read_verified_bytes(
        phase / "E3_predictions.csv", marker["files"]["E3_predictions.csv"]
    ).decode("utf-8")
    samples = []
    for prediction in csv.DictReader(predictions.splitlines()):
        key = prediction["category"], prediction["relative_path"]
        crop = crops.pop(key, None)
        if crop is None:
            continue
        target = int(prediction["label"])
        score = float(prediction["fake_score"])
        predicted = int(prediction["prediction_default"])
        if (
            prediction["image_id"] != "/".join(key)
            or int(crop["label"]) != target
            or not 0 <= score <= 1
            or predicted != (score >= config.threshold)
        ):
            raise ValueError(
                "A saved validation prediction did not match the crop identity or frozen rule."
            )
        samples.append(
            Sample(
                key[0],
                target,
                predicted,
                score,
                crop["tar_member"],
                crop["jpeg_sha256"],
                int(float(crop["jpeg_bytes"])),
            )
        )
    if crops or not samples:
        raise ValueError(
            "The local validation shard did not match its saved E3 prediction records."
        )
    return samples


def select_cohort(samples: list[Sample], threshold: float) -> list[Sample]:
    near = sorted(samples, key=lambda s: (abs(s.reference_score - threshold), s.member))
    selected = [s for s in near if s.reference_score < threshold][:4]
    selected += [s for s in near if s.reference_score >= threshold][:4]
    for category in CATEGORIES:
        by_confidence = sorted(
            (s for s in samples if s.category == category),
            key=lambda s: (-abs(s.reference_score - threshold), s.member),
        )
        selected += [s for s in by_confidence if s.reference_class == s.target][:2]
        selected += [s for s in by_confidence if s.reference_class != s.target][:1]
    return list(dict.fromkeys(selected))


def prepared_rgb(archive: tarfile.TarFile, sample: Sample) -> Image.Image:
    member = archive.getmember(sample.member)
    if not member.isfile() or member.size != sample.jpeg_bytes:
        raise ValueError("Unexpected validation member size or type.")
    stream = archive.extractfile(member)
    if stream is None:
        raise ValueError("Could not read validation crop.")
    with stream:
        payload = stream.read()
    if hashlib.sha256(payload).hexdigest() != sample.jpeg_sha256:
        raise ValueError("Validation crop SHA-256 mismatch.")
    with Image.open(BytesIO(payload)) as image:
        if (image.format, image.mode, image.size) != ("JPEG", "RGB", (224, 224)):
            raise ValueError("Unexpected prepared JPEG format.")
        return image.convert("RGB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--research-root", required=True, type=Path)
    args = parser.parse_args()
    root: Path = args.research_root
    artifacts = verify_artifacts(load_settings().artifact_dir)
    config = artifacts.config
    inference = InferenceService.from_artifacts(artifacts, "cpu")
    inference.warm_up()
    samples = select_cohort(read_samples(root, config), config.threshold)
    shard_path = root / "data/shards/dff-val-000.tar.bin"
    if sha256_file(shard_path) != config.validation_dataset.shard_sha256[SHARD]:
        raise ValueError("Local validation TAR does not match the frozen shard hash.")

    # Notebook 09 construction and torchvision recipe, with a CPU FP32 forward pass.
    with BytesIO(
        read_verified_bytes(artifacts.weights, config.weights_sha256)
    ) as stream:
        state = torch.load(stream, map_location="cpu", weights_only=True)
    reference = timm.create_model(
        "efficientnet_b0.ra_in1k", pretrained=False, num_classes=2
    )
    reference.load_state_dict(state, strict=True)
    reference.float().eval()
    del state
    transform = transforms.Compose(
        [
            transforms.ToTensor(),
            transforms.Normalize((0.485, 0.456, 0.406), (0.229, 0.224, 0.225)),
        ]
    )

    tensor_max = tensor_sum = logit_max = probability_max = 0.0
    values = 0
    differences = []
    flips = []
    outliers = []
    with tarfile.open(shard_path, "r:") as archive:
        for sample in samples:
            with prepared_rgb(archive, sample) as image:
                tensor = transform(image).unsqueeze(0)
                normalized = normalize_rgb(
                    np.array(image, dtype=np.uint8), config.input
                )
            delta = np.abs(normalized - tensor.numpy())
            tensor_max = max(tensor_max, float(delta.max()))
            tensor_sum += float(delta.sum(dtype=np.float64))
            values += delta.size

            prediction = inference.predict(normalized)
            with torch.inference_mode():
                logits = reference(tensor).float()
                probabilities = logits.softmax(dim=1)[0]
            logit_max = max(
                logit_max,
                float(np.abs(np.asarray(prediction.logits) - logits[0].numpy()).max()),
            )
            probability_max = max(
                probability_max,
                float(
                    np.abs(
                        np.asarray(
                            (prediction.real_probability, prediction.fake_probability)
                        )
                        - probabilities.numpy()
                    ).max()
                ),
            )
            difference = abs(prediction.fake_probability - sample.reference_score)
            differences.append(difference)
            if difference > SCORE_TOLERANCE:
                outliers.append(
                    {
                        "category": sample.category,
                        "saved": sample.reference_score,
                        "cpu": prediction.fake_probability,
                        "abs_difference": difference,
                    }
                )
            if prediction.class_index != sample.reference_class:
                flips.append(
                    {
                        "category": sample.category,
                        "saved": sample.reference_score,
                        "cpu": prediction.fake_probability,
                    }
                )

    print(
        json.dumps(
            {
                "samples": len(samples),
                "by_category": {
                    category: sum(s.category == category for s in samples)
                    for category in CATEGORIES
                },
                "historical_misclassifications": sum(
                    s.target != s.reference_class for s in samples
                ),
                "tensor_max_abs": tensor_max,
                "tensor_mean_abs": tensor_sum / values,
                "same_runtime_logit_max_abs": logit_max,
                "same_runtime_probability_max_abs": probability_max,
                "historical_score_max_abs": max(differences),
                "historical_score_mean_abs": sum(differences) / len(samples),
                "score_tolerance": SCORE_TOLERANCE,
                "outside_score_tolerance": outliers,
                "class_agreement": len(samples) - len(flips),
                "class_flips": flips,
            },
            indent=2,
        )
    )
    if (
        tensor_max != 0
        or logit_max > 1e-6
        or probability_max > 1e-6
        or max(differences) > SCORE_TOLERANCE
    ):
        parser.exit(1, "The parity diagnostic exceeded its numerical tolerance.\n")


if __name__ == "__main__":
    main()
