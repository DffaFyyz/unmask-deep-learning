import hashlib
import json
import os
from pathlib import Path

import pytest

from app.ml import artifacts
from app.ml.artifacts import ArtifactManifest
from app.ml.scientific_config import DeploymentConfig


@pytest.fixture
def scientific_config(
    research_files: tuple[Path, ArtifactManifest],
) -> DeploymentConfig:
    research, _manifest = research_files
    return DeploymentConfig.model_validate_json(
        (research / "deployment.json").read_bytes()
    )


@pytest.fixture(autouse=True)
def isolate_settings(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    for name in os.environ:
        if name.upper().startswith("UNMASK_"):
            monkeypatch.delenv(name)
    monkeypatch.setenv("UNMASK_ARTIFACT_DIR", str(tmp_path / "local-weights"))
    monkeypatch.chdir(tmp_path)


@pytest.fixture
def research_files(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> tuple[Path, ArtifactManifest]:
    research = tmp_path / "research"
    research.mkdir()
    weights = b"test weights"
    detector = b"test detector"
    provenance = "1" * 64

    checkpoint = {
        "arch": "efficientnet_b0",
        "timm_id": "efficientnet_b0.ra_in1k",
        "best_epoch": 6,
        "validation_roc_auc": 0.98,
        "checkpoint_sha256": provenance,
        "source_marker_sha256": provenance,
        "pretrained": {
            "timm_id": "efficientnet_b0.ra_in1k",
            "revision": "a" * 40,
            "sha256": provenance,
        },
    }
    config = {
        "experiment": "E3",
        "architecture": "efficientnet_b0.ra_in1k",
        "num_classes": 2,
        "label_mapping": {"0": "real", "1": "fake"},
        "input": {
            "shape_chw": [3, 224, 224],
            "color": "RGB",
            "tensor_range_before_normalization": [0, 1],
            "normalization": {
                "mean": [0.485, 0.456, 0.406],
                "std": [0.229, 0.224, 0.225],
            },
        },
        "face_preprocessing": {
            "repo": "opencv/opencv_zoo",
            "file": "models/detector.onnx",
            "revision": "a" * 40,
            "sha256": hashlib.sha256(detector).hexdigest(),
            "backend": "DNN_BACKEND_OPENCV",
            "target": "DNN_TARGET_CPU",
            "initial_input_size": [320, 320],
            "max_side": 640,
            "no_upscale_for_detection": True,
            "detection_resize": "INTER_LINEAR",
            "detector_color": "BGR",
            "score_threshold": 0.6,
            "nms_threshold": 0.3,
            "top_k": 5000,
            "exif_transpose": True,
            "crop_color": "RGB",
            "face_selection": "largest by box area",
            "crop_shape": "square centered on face",
            "margin": 0.25,
            "padding": "BORDER_REPLICATE",
            "target_px": 224,
            "crop_resize": "INTER_AREA if shrinking, otherwise INTER_CUBIC",
            "prepared_jpeg": {"quality": 92, "subsampling": 0},
            "no_face": "return no prediction",
        },
        "score": "softmax(logits)[1]",
        "predict_fake_if": "fake_score >= threshold",
        "threshold_policy": "default",
        "threshold": 0.5,
        "format": "PyTorch state_dict",
        "weights_dtype": "float32",
        "weights_file": "e3.pt",
        "weights_sha256": hashlib.sha256(weights).hexdigest(),
        "evaluation_forward_precision": "T4 FP16 autocast",
        "timm_version": "1.0.30",
        "approved_config_sha256": provenance,
        "checkpoint": checkpoint,
        "training_dataset": {
            "scope": "full",
            "index_sha256": provenance,
            "inventory_sha256": provenance,
            "manifest_sha256": provenance,
            "shard_sha256": {"train.tar": provenance},
            "train_rows": 41196,
            "val_rows": 8788,
        },
        "validation_dataset": {
            "split": "val",
            "rows": 8788,
            "plan_sha256": provenance,
            "shard_sha256": {"val.tar": provenance},
        },
    }
    files = {
        "e3_weights": ("e3.pt", weights),
        "yunet": ("detector.onnx", detector),
        "deployment_config": ("deployment.json", json.dumps(config).encode()),
    }
    entries = []
    for artifact_id, (name, payload) in files.items():
        (research / name).write_bytes(payload)
        entries.append(
            {
                "id": artifact_id,
                "filename": name,
                "bytes": len(payload),
                "sha256": hashlib.sha256(payload).hexdigest(),
                "purpose": "test",
                "version": "test",
                "source": name,
                "checksum_source": "test fixture",
            }
        )
    path = tmp_path / "artifact_manifest.json"
    path.write_text(
        json.dumps(
            {
                "schema_version": 1,
                "experiment": "E3",
                "approved_config_sha256": provenance,
                "artifacts": entries,
            }
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr(artifacts, "MANIFEST_PATH", path)
    return research, artifacts.load_manifest()
