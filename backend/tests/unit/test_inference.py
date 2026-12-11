import hashlib
from pathlib import Path
from typing import cast
from unittest.mock import patch

import numpy as np
import pytest
import torch
from numpy.typing import NDArray
from PIL import Image
from torch import Tensor, nn
from torchvision import transforms

from app.ml.artifacts import VerifiedArtifacts
from app.ml.inference import InferenceError, InferenceService, ModelUnavailable
from app.ml.preprocessing import normalize_rgb
from app.ml.scientific_config import DeploymentConfig


@pytest.fixture
def model_input() -> NDArray[np.float32]:
    return np.zeros((1, 3, 224, 224), dtype=np.float32)


class ConstantLogits(nn.Module):
    def __init__(self, logits: list[float]) -> None:
        super().__init__()
        self.logits = logits
        self.calls = 0

    def forward(self, images: Tensor) -> Tensor:
        self.calls += 1
        assert not self.training and torch.is_inference_mode_enabled()
        assert images.dtype == torch.float32 and images.device.type == "cpu"
        return images.new_tensor([self.logits])


@pytest.mark.parametrize(
    ("margin", "expected_class"),
    [(-2.0, "real"), (2.0, "fake"), (0.0, "fake"), (-0.0001, "real"), (0.0001, "fake")],
)
def test_uses_softmax_and_the_unrounded_frozen_cutoff(
    scientific_config: DeploymentConfig,
    model_input: NDArray[np.float32],
    margin: float,
    expected_class: str,
) -> None:
    model = ConstantLogits([0, margin])
    service = InferenceService(model, scientific_config, torch.device("cpu"))
    service.warm_up()
    result = service.predict(model_input)
    assert model.calls == 2
    assert result.label == expected_class
    assert result.class_index == (expected_class == "fake")
    assert result.fake_probability == pytest.approx(1 / (1 + np.exp(-margin)))
    assert result.real_probability + result.fake_probability == pytest.approx(1)
    assert result.confidence == (
        result.fake_probability if expected_class == "fake" else result.real_probability
    )
    assert result.threshold == 0.5 and result.device == "cpu"
    assert not torch.is_inference_mode_enabled()


@pytest.mark.parametrize("problem", ["shape", "dtype", "nonfinite"])
def test_rejects_invalid_model_input(
    scientific_config: DeploymentConfig, model_input: NDArray[np.float32], problem: str
) -> None:
    model = ConstantLogits([0, 1])
    service = InferenceService(model, scientific_config, torch.device("cpu"))
    if problem == "shape":
        model_input = model_input[0]
    elif problem == "dtype":
        model_input = model_input.astype(np.float64)
    else:
        model_input[0, 0, 0, 0] = np.nan
    with pytest.raises(InferenceError) as failure:
        service.predict(model_input)
    assert failure.value.error.code == "INVALID_MODEL_INPUT"
    assert model.calls == 0


@pytest.mark.parametrize("logits", [[1.0], [0.0, float("nan")], [float("inf"), 0.0]])
def test_rejects_invalid_outputs(
    scientific_config: DeploymentConfig,
    model_input: NDArray[np.float32],
    logits: list[float],
) -> None:
    service = InferenceService(
        ConstantLogits(logits), scientific_config, torch.device("cpu")
    )
    with pytest.raises(InferenceError) as failure:
        service.predict(model_input)
    assert failure.value.error.code == "INFERENCE_FAILED"
    with pytest.raises(ModelUnavailable, match="warm-up failed"):
        service.warm_up()


class SmallClassifier(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.classifier = nn.Linear(1280, 2)
        self.register_buffer("sentinel", torch.ones(1))

    def forward(self, images: Tensor) -> Tensor:
        return cast(Tensor, self.classifier(images.new_zeros((images.shape[0], 1280))))


def fixture_bundle(path: Path, config: DeploymentConfig) -> VerifiedArtifacts:
    config = config.model_copy(
        update={"weights_sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    )
    return VerifiedArtifacts(
        path, path.parent / "yunet.onnx", path.parent / "deployment.json", config
    )


def test_reconstructs_and_loads_strictly_once(
    tmp_path: Path,
    scientific_config: DeploymentConfig,
    model_input: NDArray[np.float32],
) -> None:
    trained = SmallClassifier()
    with torch.no_grad():
        trained.classifier.bias.copy_(torch.tensor([-1.0, 1.25]))
    weights = tmp_path / "state.pt"
    torch.save(trained.state_dict(), weights)
    artifacts = fixture_bundle(weights, scientific_config)
    fresh = SmallClassifier()
    with (
        patch("app.ml.inference.timm.create_model", return_value=fresh) as construct,
        patch("app.ml.inference.torch.load", wraps=torch.load) as load,
    ):
        service = InferenceService.from_artifacts(artifacts, "cpu")
        service.warm_up()
        assert service.predict(model_input).logits == (-1.0, 1.25)
        assert service.predict(model_input).label == "fake"
        construct.assert_called_once_with(
            "efficientnet_b0.ra_in1k", pretrained=False, num_classes=2
        )
        load.assert_called_once()
        assert load.call_args.kwargs == {"map_location": "cpu", "weights_only": True}
    assert fresh.classifier.bias.requires_grad
    assert fresh.classifier.weight.device.type == "cpu" and not fresh.training


@pytest.mark.parametrize(
    "problem",
    ["missing_key", "extra_key", "shape", "incompatible_model", "invalid_pickle"],
)
def test_rejects_incompatible_weights(
    tmp_path: Path, scientific_config: DeploymentConfig, problem: str
) -> None:
    state = SmallClassifier().state_dict()
    if problem == "missing_key":
        del state["sentinel"]
    elif problem == "extra_key":
        state["unexpected"] = torch.ones(1)
    elif problem == "shape":
        state["classifier.weight"] = torch.zeros(3, 1280)
    elif problem == "incompatible_model":
        state["sentinel"] = torch.zeros(3)
    weights = tmp_path / "state.pt"
    if problem == "invalid_pickle":
        weights.write_bytes(b"not a state dictionary")
    else:
        torch.save(state, weights)
    with (
        patch("app.ml.inference.timm.create_model", return_value=SmallClassifier()),
        pytest.raises(ModelUnavailable),
    ):
        InferenceService.from_artifacts(
            fixture_bundle(weights, scientific_config), "cpu"
        )


@pytest.mark.parametrize("missing", [True, False])
def test_does_not_deserialize_missing_or_changed_weights(
    tmp_path: Path, scientific_config: DeploymentConfig, missing: bool
) -> None:
    weights = tmp_path / "state.pt"
    weights.write_bytes(b"original")
    artifacts = fixture_bundle(weights, scientific_config)
    if missing:
        weights.unlink()
    else:
        weights.write_bytes(b"modified")
    with (
        patch("app.ml.inference.torch.load") as load,
        pytest.raises(ModelUnavailable, match="could not be verified"),
    ):
        InferenceService.from_artifacts(artifacts, "cpu")
    load.assert_not_called()


def test_explicit_cuda_does_not_fall_back(
    tmp_path: Path, scientific_config: DeploymentConfig
) -> None:
    weights = tmp_path / "state.pt"
    weights.write_bytes(b"unused")
    with (
        patch("app.ml.inference.torch.cuda.is_available", return_value=False),
        patch("app.ml.inference.torch.load") as load,
        pytest.raises(ModelUnavailable, match="CUDA was requested"),
    ):
        InferenceService.from_artifacts(
            fixture_bundle(weights, scientific_config), "cuda"
        )
    load.assert_not_called()


def test_torchvision_normalization_matches_every_pixel(
    scientific_config: DeploymentConfig,
) -> None:
    y, x = np.indices((224, 224))
    rgb = np.stack((x % 256, (y + x) % 256, (255 - y) % 256), axis=-1).astype(np.uint8)
    reference = transforms.Compose(
        [
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )(Image.fromarray(rgb)).unsqueeze(0)
    actual = normalize_rgb(rgb, scientific_config.input)
    assert reference.is_contiguous() and actual.flags.c_contiguous
    assert reference.dtype == torch.float32 and actual.shape == (1, 3, 224, 224)
    np.testing.assert_array_equal(actual, reference.numpy())
