import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.ml.artifacts import (
    ArtifactError,
    ArtifactManifest,
    artifact_path,
    provision_artifacts,
    verify_artifacts,
)
from app.ml.scientific_config import DeploymentConfig


def test_provisions_verifies_and_leaves_existing_files_untouched(
    tmp_path: Path, research_files: tuple[Path, ArtifactManifest]
) -> None:
    research, manifest = research_files
    destination = tmp_path / "bundle"
    verified = provision_artifacts(destination, research, research / "detector.onnx")
    assert verified.config.threshold == 0.5
    for item in manifest.artifacts:
        assert (destination / item.filename).read_bytes() == (
            research / item.filename
        ).read_bytes()
    inode = verified.weights.stat().st_ino
    assert provision_artifacts(destination, research, None) == verified
    assert verified.weights.stat().st_ino == inode


def test_refuses_to_overwrite_and_only_publishes_a_valid_bundle(
    tmp_path: Path, research_files: tuple[Path, ArtifactManifest]
) -> None:
    research, _manifest = research_files
    destination = tmp_path / "bundle"
    destination.mkdir()
    corrupt = destination / "detector.onnx"
    corrupt.write_bytes(b"BAD! detector")
    with pytest.raises(ArtifactError, match="yunet: SHA-256 mismatch"):
        provision_artifacts(destination, research, research / "detector.onnx")
    assert corrupt.read_bytes() == b"BAD! detector"
    assert list(destination.iterdir()) == [corrupt]


def test_missing_and_truncated_files(
    tmp_path: Path, research_files: tuple[Path, ArtifactManifest]
) -> None:
    research, _manifest = research_files
    destination = tmp_path / "bundle"
    with pytest.raises(ArtifactError, match="e3_weights: missing"):
        verify_artifacts(destination)
    verified = provision_artifacts(destination, research, research / "detector.onnx")
    verified.weights.write_bytes(b"")
    with pytest.raises(ArtifactError, match="e3_weights: size mismatch"):
        verify_artifacts(destination)


def test_rejects_escaping_paths_and_symlinks(
    tmp_path: Path, research_files: tuple[Path, ArtifactManifest]
) -> None:
    research, _manifest = research_files
    with pytest.raises(ArtifactError, match="Invalid artifact filename"):
        artifact_path(tmp_path, "../model.pt")
    (tmp_path / "model.pt").symlink_to(research / "e3.pt")
    with pytest.raises(ArtifactError, match="not a symlink"):
        artifact_path(tmp_path, "model.pt")
    with pytest.raises(ArtifactError, match="outside the research directory"):
        provision_artifacts(research / "bundle", research, research / "detector.onnx")


def test_manifest_rejects_duplicate_records(
    research_files: tuple[Path, ArtifactManifest],
) -> None:
    _research, manifest = research_files
    data = json.loads(manifest.model_dump_json())
    data["artifacts"][1] = data["artifacts"][0]
    with pytest.raises(ValidationError, match="one record and a distinct filename"):
        ArtifactManifest.model_validate_json(json.dumps(data))


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("architecture", "efficientnet_b0.other"),
        ("threshold", 1.1),
        ("threshold", 0.3394990861415863),
        ("label_mapping", {"0": "fake", "1": "real"}),
        ("num_classes", 3),
    ],
)
def test_rejects_invalid_scientific_configuration(
    research_files: tuple[Path, ArtifactManifest], field: str, value: object
) -> None:
    research, _manifest = research_files
    data = json.loads((research / "deployment.json").read_bytes())
    data[field] = value
    with pytest.raises(ValidationError, match=field):
        DeploymentConfig.model_validate_json(json.dumps(data))


def test_rejects_configuration_linked_to_the_wrong_evaluation(
    tmp_path: Path, research_files: tuple[Path, ArtifactManifest]
) -> None:
    research, manifest = research_files
    wrong_lock = manifest.model_copy(update={"approved_config_sha256": "a" * 64})
    with pytest.raises(ArtifactError, match="approved evaluation lock"):
        provision_artifacts(
            tmp_path / "bundle", research, research / "detector.onnx", wrong_lock
        )
