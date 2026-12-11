import { preparedSplits, retainedCount } from "./dataset-data";

// Notebook 06–08 run configs, validation comparison CSVs and model factory.
export const architectures = {
  resnet: {
    name: "ResNet50",
    family: "CNN baseline",
    pretrained: "resnet50.a1_in1k",
    total: 23512130,
    trainable: [4098, 14968834],
    frozen: "Stem and layers 1–3",
    fineTuned: "Residual layer4",
    head: "fc",
  },
  efficientNet: {
    name: "EfficientNet-B0",
    family: "Efficient CNN",
    pretrained: "efficientnet_b0.ra_in1k",
    total: 4010110,
    trainable: [2562, 3158302],
    frozen: "Stem and earlier block stages",
    fineTuned: "Last two block stages, conv_head and bn2 affine",
    head: "classifier",
  },
  deit: {
    name: "DeiT-Tiny",
    family: "Vision Transformer",
    pretrained: "deit_tiny_patch16_224.fb_in1k",
    total: 5524802,
    trainable: [386, 1335362],
    frozen: "Patch projection, embeddings and blocks 0–8",
    fineTuned: "Blocks 9–11 and final LayerNorm",
    head: "head",
  },
} as const;

export type ArchitectureId = keyof typeof architectures;
export const architectureIds = [
  "resnet",
  "efficientNet",
  "deit",
] as const satisfies readonly ArchitectureId[];
const backboneLearningRates = ["0.0001", "0.00003"] as const;

export const experimentBranches = [
  {
    id: "E1",
    architecture: "resnet",
    backboneLr: backboneLearningRates[0],
    bestEpoch: 6,
    validationRocAuc: 0.9743118331386222,
  },
  {
    id: "E2",
    architecture: "resnet",
    backboneLr: backboneLearningRates[1],
    bestEpoch: 6,
    validationRocAuc: 0.9647072475832376,
  },
  {
    id: "E3",
    architecture: "efficientNet",
    backboneLr: backboneLearningRates[0],
    bestEpoch: 6,
    validationRocAuc: 0.98570478964467,
  },
  {
    id: "E4",
    architecture: "efficientNet",
    backboneLr: backboneLearningRates[1],
    bestEpoch: 6,
    validationRocAuc: 0.979605288918621,
  },
  {
    id: "E5",
    architecture: "deit",
    backboneLr: backboneLearningRates[0],
    bestEpoch: 6,
    validationRocAuc: 0.9661871849497256,
  },
  {
    id: "E6",
    architecture: "deit",
    backboneLr: backboneLearningRates[1],
    bestEpoch: 6,
    validationRocAuc: 0.958291026224572,
  },
] as const satisfies readonly {
  id: string;
  architecture: ArchitectureId;
  backboneLr: string;
  bestEpoch: number;
  validationRocAuc: number;
}[];

export const trainingProtocol = {
  seed: 42,
  batchSize: 32,
  loaderWorkers: 2,
  optimizer: "AdamW",
  loss: "CrossEntropyLoss",
  weightDecay: 0.01,
  scheduler: null,
  precision: "FP16 autocast with gradient scaling",
  hardware: "Kaggle T4 × 2",
  stage1: { headLr: 0.001, epochs: 2 },
  stage2: {
    headLr: Number(backboneLearningRates[0]),
    maxEpochs: 6,
    patience: 3,
  },
  augmentation: {
    flipProbability: 0.5,
    rotationDegrees: 5,
    rotationFill: [124, 116, 104],
    rotationInterpolation: "bilinear",
    brightness: 0.1,
    contrast: 0.1,
  },
  normalization: { mean: [0.485, 0.456, 0.406], std: [0.229, 0.224, 0.225] },
} as const;

// Notebook 09 Phase A/B policy, unrounded.
export const evaluationPolicy = {
  defaultThreshold: 0.5,
  deploymentId: "E3",
  validationF1Thresholds: {
    E1: 0.26478591561317444,
    E3: 0.3394990861415863,
    E5: 0.5803520083427429,
  },
} as const;

export const researchStudy = {
  dataset: "DeepFakeFace",
  architectures: Object.values(architectures),
  experiments: experimentBranches.length,
  backboneLearningRates,
  deployment: {
    architecture: architectures.efficientNet,
    experiment: evaluationPolicy.deploymentId,
    threshold: evaluationPolicy.defaultThreshold,
    // Notebook 09, Phase B test_metrics.csv, E3 / default.
    test: {
      samples: retainedCount(preparedSplits[2]),
      accuracy: 0.9381092722738608,
      fakeF1: 0.9376712328767123,
      rocAuc: 0.984405471965477,
    },
  },
} as const;
