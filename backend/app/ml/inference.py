"""Classify one already-normalized face using the frozen E3 policy."""

from dataclasses import dataclass
from io import BytesIO
from pickle import UnpicklingError
from threading import Lock
from time import perf_counter
from typing import Literal

import numpy as np
import timm
import torch
from numpy.typing import NDArray
from torch import Tensor, nn

from app.core.application_error import ApplicationError

from .artifacts import ArtifactError, VerifiedArtifacts, read_verified_bytes
from .scientific_config import Architecture, DeploymentConfig

type InferenceDevice = Literal["cpu", "cuda"]


class InferenceError(ApplicationError):
    pass


class ModelUnavailable(InferenceError):
    def __init__(self, message: str) -> None:
        super().__init__(503, "MODEL_UNAVAILABLE", message)


@dataclass(frozen=True)
class Prediction:
    architecture: Architecture
    experiment: Literal["E3"]
    class_index: Literal[0, 1]
    label: Literal["real", "fake"]
    logits: tuple[float, float]
    real_probability: float
    fake_probability: float
    confidence: float
    threshold: float
    device: str
    inference_ms: float


def _resolve_device(requested: InferenceDevice) -> torch.device:
    if requested == "cuda":
        if not torch.cuda.is_available():
            raise ModelUnavailable(
                "CUDA was requested but is unavailable in this runtime."
            )
        return torch.device("cuda:0")
    return torch.device("cpu")


class InferenceService:
    def __init__(
        self, model: nn.Module, config: DeploymentConfig, device: torch.device
    ) -> None:
        self._model = model.eval()
        self._config = config
        self._device = device
        self._lock = Lock()

    @classmethod
    def from_artifacts(
        cls, artifacts: VerifiedArtifacts, requested_device: InferenceDevice
    ) -> "InferenceService":
        device = _resolve_device(requested_device)
        config = artifacts.config
        try:
            weights = read_verified_bytes(artifacts.weights, config.weights_sha256)
        except ArtifactError:
            raise ModelUnavailable(
                "The approved E3 state dictionary could not be verified."
            ) from None
        try:
            with BytesIO(weights) as stream:
                state = torch.load(stream, map_location="cpu", weights_only=True)
            if not isinstance(state, dict):
                raise ModelUnavailable(
                    "E3 weights must contain a plain state dictionary."
                )
            classifier_weight = state.get("classifier.weight")
            classifier_bias = state.get("classifier.bias")
            if (
                not isinstance(classifier_weight, Tensor)
                or classifier_weight.shape != (config.num_classes, 1280)
                or not isinstance(classifier_bias, Tensor)
                or classifier_bias.shape != (config.num_classes,)
            ):
                raise ModelUnavailable(
                    "The E3 classifier dimensions do not match the deployment configuration."
                )
            model = timm.create_model(
                config.architecture, pretrained=False, num_classes=config.num_classes
            )
            model.load_state_dict(state, strict=True)
            model.to(device=device, dtype=torch.float32)
        except (
            OSError,
            RuntimeError,
            TypeError,
            ValueError,
            UnpicklingError,
            EOFError,
        ):
            raise ModelUnavailable(
                "The approved E3 model could not be initialized on the configured device."
            ) from None
        return cls(model, config, device)

    def warm_up(self) -> None:
        """Validate one synthetic forward pass before advertising readiness."""
        try:
            self.predict(np.zeros((1, *self._config.input.shape_chw), dtype=np.float32))
        except InferenceError:
            raise ModelUnavailable("EfficientNet-B0 warm-up failed.") from None

    def predict(self, model_input: NDArray[np.float32]) -> Prediction:
        config = self._config
        if (
            model_input.shape != (1, *config.input.shape_chw)
            or model_input.dtype != np.float32
            or not np.isfinite(model_input).all()
        ):
            raise InferenceError(
                422,
                "INVALID_MODEL_INPUT",
                "Expected finite float32 model input with shape [1, 3, 224, 224].",
            )
        with self._lock, torch.inference_mode():
            started = perf_counter()
            try:
                array = np.require(model_input, requirements=["C", "W"])
                batch = torch.from_numpy(array).to(self._device)
                output: object = self._model(batch)
                if not isinstance(output, Tensor) or output.shape != (
                    1,
                    config.num_classes,
                ):
                    raise InferenceError(
                        500, "INFERENCE_FAILED", "Unexpected model output shape."
                    )
                logits = output.float()
                if not bool(torch.isfinite(logits).all()):
                    raise InferenceError(
                        500, "INFERENCE_FAILED", "The model returned non-finite logits."
                    )
                probabilities = logits.softmax(dim=1)[0].cpu()
                real, fake = float(probabilities[0]), float(probabilities[1])
                pair = logits[0].cpu()
                raw_logits = (float(pair[0]), float(pair[1]))
            except (RuntimeError, ValueError, TypeError):
                raise InferenceError(
                    500, "INFERENCE_FAILED", "Model inference could not be completed."
                ) from None
            elapsed = (perf_counter() - started) * 1000
        is_fake = fake >= config.threshold
        return Prediction(
            architecture=config.architecture,
            experiment=config.experiment,
            class_index=1 if is_fake else 0,
            label=config.label_mapping.index_1
            if is_fake
            else config.label_mapping.index_0,
            logits=raw_logits,
            real_probability=real,
            fake_probability=fake,
            confidence=fake if is_fake else real,
            threshold=config.threshold,
            device=str(self._device),
            inference_ms=elapsed,
        )
