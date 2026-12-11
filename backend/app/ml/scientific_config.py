"""Typed view of the original Notebook 09 deployment export."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

type Sha256 = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]
type Probability = Annotated[float, Field(ge=0, le=1)]
type Architecture = Literal["efficientnet_b0.ra_in1k"]


class ResearchConfig(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, strict=True)


class LabelMapping(ResearchConfig):
    index_0: Literal["real"] = Field(alias="0")
    index_1: Literal["fake"] = Field(alias="1")


class Normalization(ResearchConfig):
    mean: tuple[Probability, Probability, Probability]
    std: tuple[
        Annotated[float, Field(gt=0, le=1)],
        Annotated[float, Field(gt=0, le=1)],
        Annotated[float, Field(gt=0, le=1)],
    ]


class ModelInput(ResearchConfig):
    shape_chw: tuple[Literal[3], Literal[224], Literal[224]]
    color: Literal["RGB"]
    normalization: Normalization
    tensor_range_before_normalization: tuple[Literal[0], Literal[1]]


class PreparedJpeg(ResearchConfig):
    quality: Literal[92]
    subsampling: Literal[0]


class FacePreprocessing(ResearchConfig):
    repo: Literal["opencv/opencv_zoo"]
    file: str
    revision: Annotated[str, Field(pattern=r"^[0-9a-f]{40}$")]
    sha256: Sha256
    backend: Literal["DNN_BACKEND_OPENCV"]
    target: Literal["DNN_TARGET_CPU"]
    initial_input_size: tuple[Literal[320], Literal[320]]
    max_side: Literal[640]
    no_upscale_for_detection: Literal[True]
    detection_resize: Literal["INTER_LINEAR"]
    detector_color: Literal["BGR"]
    score_threshold: Probability
    nms_threshold: Probability
    top_k: Literal[5000]
    exif_transpose: Literal[True]
    crop_color: Literal["RGB"]
    face_selection: Literal["largest by box area"]
    crop_shape: str
    margin: Probability
    padding: Literal["BORDER_REPLICATE"]
    target_px: Literal[224]
    crop_resize: Literal["INTER_AREA if shrinking, otherwise INTER_CUBIC"]
    prepared_jpeg: PreparedJpeg
    no_face: Literal["return no prediction"]


class PretrainedSource(ResearchConfig):
    timm_id: Architecture
    revision: Annotated[str, Field(pattern=r"^[0-9a-f]{40}$")]
    sha256: Sha256


class Checkpoint(ResearchConfig):
    arch: Literal["efficientnet_b0"]
    timm_id: Architecture
    best_epoch: Literal[6]
    checkpoint_sha256: Sha256
    source_marker_sha256: Sha256
    validation_roc_auc: Probability
    pretrained: PretrainedSource


class TrainingDataset(ResearchConfig):
    scope: Literal["full"]
    index_sha256: Sha256
    inventory_sha256: Sha256
    manifest_sha256: Sha256
    shard_sha256: dict[str, Sha256]
    train_rows: Literal[41196]
    val_rows: Literal[8788]


class ValidationDataset(ResearchConfig):
    split: Literal["val"]
    rows: Literal[8788]
    plan_sha256: Sha256
    shard_sha256: dict[str, Sha256]


class DeploymentConfig(ResearchConfig):
    experiment: Literal["E3"]
    architecture: Architecture
    num_classes: Literal[2]
    label_mapping: LabelMapping
    input: ModelInput
    face_preprocessing: FacePreprocessing
    score: Literal["softmax(logits)[1]"]
    predict_fake_if: Literal["fake_score >= threshold"]
    threshold: Probability
    threshold_policy: Literal["default"]
    format: Literal["PyTorch state_dict"]
    weights_dtype: Literal["float32"]
    weights_file: str
    weights_sha256: Sha256
    timm_version: Literal["1.0.30"]
    evaluation_forward_precision: Literal["T4 FP16 autocast"]
    approved_config_sha256: Sha256
    checkpoint: Checkpoint
    training_dataset: TrainingDataset
    validation_dataset: ValidationDataset

    @field_validator("threshold")
    @classmethod
    def check_frozen_threshold(cls, threshold: float) -> float:
        if threshold != 0.5:
            raise ValueError("The approved E3 deployment threshold is 0.5.")
        return threshold
