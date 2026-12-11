import {
  architectures,
  evaluationPolicy,
  experimentBranches,
  trainingProtocol,
  type ArchitectureId,
} from "../research-data";
import { datasetCategories } from "../dataset-data";
import exported from "./evaluation.json";

export type ExperimentId = (typeof experimentBranches)[number]["id"];
export type Representative =
  keyof typeof evaluationPolicy.validationF1Thresholds;
export type Split = "val" | "test";
export type Policy = "default" | "validation_f1";
export type CategoryId = (typeof datasetCategories)[number]["id"];
export type Metric =
  "roc_auc" | "loss" | "accuracy" | "precision" | "recall" | "f1";
type Metrics = Record<Metric, number>;
export type Matrix = Record<"tn" | "fp" | "fn" | "tp", number>;
type Classification = Record<
  Exclude<Metric, "roc_auc" | "loss"> | "specificity" | "false_positive_rate",
  number
>;
type Ranking = Record<
  "roc_auc" | "average_precision" | "cross_entropy" | "brier_score" | "ece",
  number
>;
export type FinalMetric = keyof Classification | keyof Ranking;
type Epoch = { epoch: number; train: Metrics | null; val: Metrics };
type Bin = {
  lower: number;
  upper: number;
  count: number;
  mean: number | null;
  observed: number | null;
};
type Operating = {
  matrix: Matrix;
  metrics: Classification;
  categories: Record<CategoryId, { correct: number; samples: number }>;
};
type Evaluation = {
  operating: Record<Policy, Operating>;
  ranking: Ranking;
  bins: Bin[];
  extremeFakeScores: Record<"FP" | "FN", number>;
};

export const evaluationData: {
  training: {
    stage1: Record<ArchitectureId, { bestEpoch: number; rows: Epoch[] }>;
    stage2: Record<ExperimentId, Epoch[]>;
  };
  evaluation: Record<
    Split,
    {
      models: Record<Representative, Evaluation>;
      sharedErrors: Record<CategoryId, number>;
    }
  >;
  lock: {
    sha256: string;
    calibrationBins: number;
    defaultThreshold: number;
    deployment: { experiment: string; policy: string; threshold: number };
    validationF1Thresholds: Record<Representative, number>;
  };
} = exported;

export const representatives = Object.keys(
  evaluationPolicy.validationF1Thresholds,
) as Representative[];

export const experiments = experimentBranches.map((branch) => {
  const stage1 = evaluationData.training.stage1[branch.architecture];
  const stage2 = evaluationData.training.stage2[branch.id];
  const selected = stage2.find(({ epoch }) => epoch === branch.bestEpoch)!;
  const baseline = stage1.rows.find(({ epoch }) => epoch === stage1.bestEpoch)!;
  return {
    ...branch,
    model: architectures[branch.architecture],
    stage1,
    stage2,
    selected,
    baseline,
    gain: selected.val.roc_auc - baseline.val.roc_auc,
  };
});

export type Experiment = (typeof experiments)[number];

export function selectExperiments(
  architecture: ArchitectureId | "all",
  metric: Metric,
  sort: "experiment" | "performance",
) {
  const rows = experiments.filter(
    (row) => architecture === "all" || row.architecture === architecture,
  );
  if (sort === "performance") {
    const direction = metric === "loss" ? 1 : -1;
    rows.sort(
      (a, b) => direction * (a.selected.val[metric] - b.selected.val[metric]),
    );
  }
  return rows;
}

export function learningHistory(experiment: ExperimentId, includeHead = true) {
  const { stage1, stage2, bestEpoch } = experiments.find(
    ({ id }) => id === experiment,
  )!;
  const offset = includeHead ? trainingProtocol.stage1.epochs + 1 : 0;
  return [
    ...(includeHead
      ? stage1.rows.map((row) => ({
          ...row,
          x: row.epoch,
          stage: 1,
          selected: false,
        }))
      : []),
    ...stage2.map((row) => ({
      ...row,
      x: row.epoch + offset,
      stage: 2,
      selected: row.epoch === bestEpoch,
    })),
  ];
}

export function finalResult(id: ExperimentId, split: Split) {
  const models: Partial<Record<ExperimentId, Evaluation>> =
    evaluationData.evaluation[split].models;
  return models[id];
}

export function threshold(id: Representative, policy: Policy) {
  return policy === "default"
    ? evaluationPolicy.defaultThreshold
    : evaluationPolicy.validationF1Thresholds[id];
}

export function classification({ tn, fp, fn, tp }: Matrix): Classification {
  return {
    accuracy: (tn + tp) / (tn + fp + fn + tp),
    precision: tp / Math.max(1, tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
    specificity: tn / (tn + fp),
    false_positive_rate: fp / (tn + fp),
  };
}

export function splitComparison(
  id: Representative,
  policy: Policy,
  metric: FinalMetric,
) {
  const read = (split: Split) => {
    const { operating, ranking } = evaluationData.evaluation[split].models[id];
    return metric in ranking
      ? ranking[metric as keyof Ranking]
      : operating[policy].metrics[metric as keyof Classification];
  };
  const validation = read("val");
  const test = read("test");
  return { validation, test, difference: test - validation };
}

export function populatedBins(bins: readonly Bin[]) {
  return bins.filter(
    (bin): bin is Bin & { mean: number; observed: number } =>
      bin.count > 0 && bin.mean !== null && bin.observed !== null,
  );
}
