"""Provision or verify deployment files, without importing any ML packages."""

import argparse
from pathlib import Path

from app.ml.artifacts import (
    DEFAULT_ARTIFACT_DIR,
    ArtifactError,
    load_manifest,
    provision_artifacts,
    verify_artifacts,
)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, default=DEFAULT_ARTIFACT_DIR)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser(
        "verify", help="Verify the local files against the tracked manifest"
    )
    provision = commands.add_parser(
        "provision", help="Copy exact artifacts from local sources"
    )
    provision.add_argument("--research-root", required=True, type=Path)
    provision.add_argument("--yunet", type=Path, help="Path to the pinned ONNX file")
    args = parser.parse_args()

    try:
        manifest = load_manifest()
        if args.command == "provision":
            provision_artifacts(
                args.directory, args.research_root, args.yunet, manifest
            )
        else:
            verify_artifacts(args.directory, manifest)
    except (ArtifactError, OSError) as exc:
        parser.exit(1, f"Artifact {args.command} failed: {exc}\n")

    for entry in manifest.artifacts:
        print(
            f"Verified {entry.filename}: {entry.bytes:,} bytes, SHA-256 {entry.sha256}"
        )


if __name__ == "__main__":
    main()
