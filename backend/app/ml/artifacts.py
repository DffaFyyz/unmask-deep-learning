"""Offline checks for the files used by the future inference runtime."""

import hashlib
import re
import shutil
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from typing import Annotated, Literal, Self

from pydantic import Field, ValidationError, model_validator

from .scientific_config import DeploymentConfig, ResearchConfig, Sha256

DEFAULT_ARTIFACT_DIR = Path(__file__).resolve().parents[2] / "weights"
MANIFEST_PATH = DEFAULT_ARTIFACT_DIR / "artifact_manifest.json"
type ArtifactId = Literal["e3_weights", "yunet", "deployment_config"]
ARTIFACT_IDS = {"e3_weights", "yunet", "deployment_config"}
FILENAME_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9_.-]*$"


class ArtifactError(RuntimeError):
    pass


class Artifact(ResearchConfig):
    id: ArtifactId
    filename: Annotated[str, Field(pattern=FILENAME_PATTERN)]
    purpose: str
    version: str
    bytes: Annotated[int, Field(gt=0)]
    sha256: Sha256
    source: str
    checksum_source: str


class ArtifactManifest(ResearchConfig):
    schema_version: Literal[1]
    experiment: Literal["E3"]
    approved_config_sha256: Sha256
    artifacts: tuple[Artifact, ...]

    @model_validator(mode="after")
    def validate_entries(self) -> Self:
        ids = {artifact.id for artifact in self.artifacts}
        names = {artifact.filename.casefold() for artifact in self.artifacts}
        if (
            ids != ARTIFACT_IDS
            or len(self.artifacts) != len(ids)
            or len(names) != len(ids)
        ):
            raise ValueError(
                "Expected one record and a distinct filename for each artifact."
            )
        return self


@dataclass(frozen=True)
class VerifiedArtifacts:
    weights: Path
    yunet: Path
    config_path: Path
    config: DeploymentConfig


def load_manifest() -> ArtifactManifest:
    try:
        return ArtifactManifest.model_validate_json(MANIFEST_PATH.read_bytes())
    except (OSError, ValidationError) as exc:
        raise ArtifactError(
            f"Cannot read the deployment manifest at {MANIFEST_PATH}: {exc}"
        ) from exc


def artifact_path(directory: Path, filename: str) -> Path:
    if not re.fullmatch(FILENAME_PATTERN, filename):
        raise ArtifactError(f"Invalid artifact filename: {filename!r}")
    try:
        path = directory.resolve() / filename
        if path.is_symlink():
            raise ArtifactError(
                f"Artifact must be a regular local file, not a symlink: {path}"
            )
    except OSError as exc:
        raise ArtifactError(
            f"Cannot access artifact path {directory / filename}: {exc}"
        ) from exc
    return path


def sha256_file(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_verified_bytes(path: Path, expected_sha256: str) -> bytes:
    """Return the same bytes that were hashed, before a model parser sees them."""
    try:
        data = path.read_bytes()
    except OSError as exc:
        raise ArtifactError(f"Cannot read model artifact {path}.") from exc
    if hashlib.sha256(data).hexdigest() != expected_sha256:
        raise ArtifactError(f"SHA-256 mismatch at {path}.")
    return data


def verify_file(path: Path, artifact: Artifact) -> None:
    try:
        if not path.is_file():
            raise ArtifactError(f"{artifact.id}: missing artifact file at {path}")
        size = path.stat().st_size
        if size != artifact.bytes:
            raise ArtifactError(
                f"{artifact.id}: size mismatch at {path}; expected {artifact.bytes}, got {size} bytes."
            )
        digest = sha256_file(path)
    except OSError as exc:
        raise ArtifactError(f"{artifact.id}: cannot read {path}: {exc}") from exc
    if digest != artifact.sha256:
        raise ArtifactError(
            f"{artifact.id}: SHA-256 mismatch at {path}; expected {artifact.sha256}, got {digest}."
        )


def _read_bundle(
    manifest: ArtifactManifest, paths: dict[ArtifactId, Path]
) -> VerifiedArtifacts:
    config_path = paths["deployment_config"]
    try:
        config = DeploymentConfig.model_validate_json(config_path.read_bytes())
    except (OSError, ValidationError) as exc:
        raise ArtifactError(
            f"Cannot read the scientific configuration at {config_path}: {exc}"
        ) from exc

    entries = {entry.id: entry for entry in manifest.artifacts}
    weights = entries["e3_weights"]
    yunet = entries["yunet"]
    if (config.weights_file, config.weights_sha256) != (
        weights.filename,
        weights.sha256,
    ):
        raise ArtifactError(
            "Scientific configuration does not reference the manifest's E3 weights."
        )
    face = config.face_preprocessing
    if (PurePosixPath(face.file).name, face.sha256) != (yunet.filename, yunet.sha256):
        raise ArtifactError(
            "Scientific configuration does not reference the manifest's YuNet detector."
        )
    if config.approved_config_sha256 != manifest.approved_config_sha256:
        raise ArtifactError(
            "Scientific configuration does not reference the approved evaluation lock."
        )
    return VerifiedArtifacts(paths["e3_weights"], paths["yunet"], config_path, config)


def verify_artifacts(
    directory: Path, manifest: ArtifactManifest | None = None
) -> VerifiedArtifacts:
    manifest = load_manifest() if manifest is None else manifest
    paths = {}
    for entry in manifest.artifacts:
        path = artifact_path(directory, entry.filename)
        verify_file(path, entry)
        paths[entry.id] = path
    return _read_bundle(manifest, paths)


def _source_path(
    artifact: Artifact, research_root: Path, yunet_source: Path | None
) -> Path:
    if artifact.id == "yunet":
        if yunet_source is None:
            raise ArtifactError(
                "YuNet must be provided locally via --yunet. See RESEARCH_HANDOFF.md."
            )
        return yunet_source
    path = (research_root / artifact.source).resolve()
    if not path.is_relative_to(research_root):
        raise ArtifactError(
            f"Research source escapes the selected research directory: {artifact.source}"
        )
    return path


def provision_artifacts(
    directory: Path,
    research_root: Path,
    yunet_source: Path | None,
    manifest: ArtifactManifest | None = None,
) -> VerifiedArtifacts:
    manifest = load_manifest() if manifest is None else manifest
    directory, research_root = directory.resolve(), research_root.resolve()
    if not research_root.is_dir():
        raise ArtifactError(f"Research directory does not exist: {research_root}")
    if directory.is_relative_to(research_root):
        raise ArtifactError(
            "The artifact destination must be outside the research directory."
        )
    directory.mkdir(parents=True, exist_ok=True)

    with TemporaryDirectory(prefix=".provision-", dir=directory) as staging:
        paths = {}
        pending = []
        for entry in manifest.artifacts:
            destination = artifact_path(directory, entry.filename)
            if destination.exists():
                verify_file(destination, entry)
                paths[entry.id] = destination
                continue
            source = _source_path(entry, research_root, yunet_source)
            verify_file(source, entry)
            staged = Path(staging) / entry.filename
            shutil.copyfile(source, staged)
            verify_file(staged, entry)
            paths[entry.id] = staged
            pending.append((staged, destination, entry))
        _read_bundle(manifest, paths)

        for staged, destination, entry in pending:
            try:
                # Publish only verified bytes without replacing a concurrent or existing file.
                destination.hardlink_to(staged)
            except FileExistsError:
                verify_file(artifact_path(directory, entry.filename), entry)

    return verify_artifacts(directory, manifest)
