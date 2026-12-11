import {
  architectures,
  architectureIds,
  type ArchitectureId,
} from "@/features/research/research-data";
import {
  experiments,
  representatives,
  type FinalMetric,
  type Metric,
  type Policy,
  type Split,
} from "@/features/research/evaluation/data";

export const sections = [
  {
    id: "evaluation-overview",
    label: "Overview",
    heading: "The selected model",
  },
  {
    id: "experiment-comparison",
    label: "Experiment comparison",
    heading: "Six experiments. Three architectures.",
  },
  {
    id: "training-dynamics",
    label: "Training dynamics",
    heading: "Understanding how models learn.",
  },
  {
    id: "held-out-evaluation",
    label: "Held-out evaluation",
    heading: "Testing beyond validation.",
  },
  {
    id: "decision-threshold",
    label: "Decision threshold",
    heading: "Where we draw the line.",
  },
  {
    id: "performance-analysis",
    label: "Deeper performance",
    heading: "Looking deeper.",
  },
  {
    id: "research-findings",
    label: "Findings and limits",
    heading: "What we learned.",
  },
] as const;

export const ink = {
  resnet: "var(--information)",
  efficientNet: "var(--primary)",
  deit: "#c4a7fa",
} satisfies Record<ArchitectureId, string>;

export const metricNames = {
  roc_auc: "ROC-AUC",
  loss: "Cross-entropy loss",
  accuracy: "Accuracy",
  precision: "Fake precision",
  recall: "Fake recall",
  f1: "Fake F1",
  specificity: "Specificity",
  false_positive_rate: "False-positive rate",
  cross_entropy: "Cross-entropy loss",
  average_precision: "Average precision",
  brier_score: "Brier score",
  ece: "Expected Calibration Error",
} satisfies Record<Metric | FinalMetric, string>;

export const trainingMetrics: Metric[] = [
  "roc_auc",
  "accuracy",
  "precision",
  "recall",
  "f1",
  "loss",
];
export const classificationMetrics = [
  "accuracy",
  "precision",
  "recall",
  "f1",
  "specificity",
  "false_positive_rate",
] as const;

export function decimal(value: number) {
  return value.toFixed(4);
}

export function percent(value: number, digits = 2) {
  return `${(value * 100).toFixed(digits)}%`;
}

export function signed(value: number, digits = 4) {
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`;
}

export const count = new Intl.NumberFormat("en").format;

export const modelOptions = experiments.map(({ id, model }) => ({
  id,
  label: `${id} / ${model.name}`,
}));
export const representativeOptions = representatives.map((id) => ({
  id,
  label: modelOptions.find((option) => option.id === id)!.label,
}));
export const architectureOptions = architectureIds.map((id) => ({
  id,
  label: architectures[id].name,
}));
export const splitOptions = [
  { id: "val", label: "Validation" },
  { id: "test", label: "Held-out test" },
] as const satisfies readonly { id: Split; label: string }[];
export const policyOptions = [
  { id: "default", label: "Default (0.5)" },
  { id: "validation_f1", label: "Validation F1 optimum" },
] as const satisfies readonly { id: Policy; label: string }[];
