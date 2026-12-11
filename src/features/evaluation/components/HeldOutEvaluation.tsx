import { useState } from "react";
import {
  Figure,
  TechnicalNote,
} from "@/features/methodology/components/JournalElements";
import {
  evaluationData,
  experiments,
  representatives,
  splitComparison,
  threshold,
  type FinalMetric,
  type Policy,
} from "@/features/research/evaluation/data";
import {
  classificationMetrics,
  decimal,
  ink,
  metricNames,
  signed,
  policyOptions,
} from "../report";
import { DataTable, ReportSection, Select } from "./ReportElements";

const metrics: FinalMetric[] = [
  "roc_auc",
  "average_precision",
  ...classificationMetrics,
  "cross_entropy",
  "brier_score",
  "ece",
];
const independent: FinalMetric[] = [
  "roc_auc",
  "average_precision",
  "cross_entropy",
  "brier_score",
  "ece",
];
const protocol = [
  [
    "Compare six runs",
    "Use original validation ROC-AUC at each selected checkpoint.",
  ],
  ["Advance three", "E1, E3 and E5 represent their respective architectures."],
  [
    "Name the deployment model",
    "E3 leads on validation. Approve the default 0.5 threshold.",
  ],
  [
    "Freeze Phase A",
    "Reproduce validation metrics, derive the secondary F1 thresholds and approve the configuration digest.",
  ],
  [
    "Open the test split in Phase B",
    "Apply both frozen policies to the held-out crops without refitting or replacing E3.",
  ],
] as const;

export function HeldOutEvaluation() {
  const [metric, setMetric] = useState<FinalMetric>("roc_auc");
  const [policy, setPolicy] = useState<Policy>("default");
  const isIndependent = independent.includes(metric);
  const rows = representatives.map((id) => ({
    ...experiments.find((run) => run.id === id)!,
    id,
    ...splitComparison(id, policy, metric),
  }));
  const loss = metric === "cross_entropy";
  const axisMax = loss ? 0.5 : 1;
  return (
    <ReportSection
      index={3}
      sources={[
        "Notebook 09 and evaluator: Phase A evaluation_config.json, val_metrics.csv and the validation reproduction reports.",
        "Notebook 09, Phase B: byte-identical frozen configuration, test_metrics.csv, validation_vs_test.csv and deployment_config.json.",
        "Finalized dataset audit: retained validation and test distributions.",
      ]}
    >
      <p>
        Validation chose the models and threshold policies. Only then did the
        held-out split measure how well those choices carried over to a
        different set of DeepFakeFace crops.
      </p>
      <ol className="evaluation-protocol">
        {protocol.map(([title, text]) => (
          <li key={title}>
            <strong>{title}</strong>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <Figure
        id="split-comparison"
        number="04"
        title="Validation compared with test"
        kind="Notebook 09 · reproduced evaluation"
        caption="The test ROC-AUC changes were small and kept the ordering of the representatives. This supports transfer within DeepFakeFace under the same preparation and source mixture. It does not establish statistical equivalence, rule out training overfit, or measure transfer to other datasets, unseen generators or arbitrary uploads."
      >
        <div className="evaluation-controls">
          <Select
            label="Metric"
            value={metric}
            onChange={setMetric}
            options={metrics.map((id) => ({ id, label: metricNames[id] }))}
          />
          <Select
            label="Threshold policy"
            value={policy}
            onChange={setPolicy}
            options={policyOptions}
          />
        </div>
        <p className="evaluation-meta mb-3">
          {metricNames[metric]} ·{" "}
          {isIndependent
            ? "Independent of threshold"
            : "Same frozen policy on both splits"}
        </p>
        <div className="evaluation-meta mb-3 flex flex-wrap gap-x-4">
          <span>○ Validation</span>
          <span>◆ Test</span>
        </div>
        <ul className="evaluation-bars">
          {rows.map(({ id, model, architecture, validation, test }) => (
            <li key={id}>
              <div className="evaluation-bar-label">
                <span>
                  <strong>{id}</strong> {model.name}
                </span>
              </div>
              <div
                className="evaluation-pair-track"
                aria-hidden="true"
                style={{ color: ink[architecture] }}
              >
                <span
                  className="evaluation-pair-line"
                  style={{
                    left: `${(Math.min(validation, test) / axisMax) * 100}%`,
                    width: `${(Math.abs(test - validation) / axisMax) * 100}%`,
                  }}
                />
                <span
                  className="evaluation-pair-dot"
                  style={{ left: `${(validation / axisMax) * 100}%` }}
                />
                <span
                  className="evaluation-pair-diamond"
                  style={{ left: `${(test / axisMax) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <div className="evaluation-scale" aria-hidden="true">
          <span>0</span>
          <span>{axisMax / 2}</span>
          <span>{axisMax}</span>
        </div>
        <DataTable
          caption={`${metricNames[metric]}: test minus validation`}
          headers={[
            "Run",
            "Validation",
            "Test",
            "Test − val",
            ...(isIndependent ? [] : ["Threshold"]),
          ]}
          rows={rows.map(({ id, validation, test, difference }) => [
            id,
            decimal(validation),
            decimal(test),
            signed(difference),
            ...(isIndependent ? [] : [decimal(threshold(id, policy))]),
          ])}
        />
      </Figure>
      <p>
        E2, E4 and E6 were not advanced to final evaluation. They have no
        held-out test results under this protocol.
      </p>
      <TechnicalNote title="Reproducing validation and locking the test">
        <p>
          All 18 Phase A reproduction checks passed. One E5 validation fake
          scored exactly 0.5. The training run's argmax resolved the tie as
          Real, while Notebook 09 used <code>fake_score &gt;= 0.5</code> and
          classified it as Fake. This reduced the false-negative count by one
          and left ROC-AUC unchanged. Sections 02 and 03 use original run
          values. Comparisons here and below use Notebook 09.
        </p>
        <p>
          Phase A and Phase B used the same approved configuration. The Phase A
          digest was <code>{evaluationData.lock.sha256}</code>.
        </p>
      </TechnicalNote>
    </ReportSection>
  );
}
