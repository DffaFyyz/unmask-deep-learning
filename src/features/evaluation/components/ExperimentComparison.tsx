import { useState } from "react";
import {
  Figure,
  TechnicalNote,
} from "@/features/methodology/components/JournalElements";
import {
  evaluationPolicy,
  trainingProtocol,
  type ArchitectureId,
} from "@/features/research/research-data";
import {
  experiments,
  selectExperiments,
  type Metric,
} from "@/features/research/evaluation/data";
import {
  decimal,
  ink,
  metricNames,
  signed,
  trainingMetrics,
  architectureOptions,
} from "../report";
import { DataTable, ReportSection, Select } from "./ReportElements";

export function ExperimentComparison() {
  const [metric, setMetric] = useState<Metric>("roc_auc");
  const [architecture, setArchitecture] = useState<ArchitectureId | "all">(
    "all",
  );
  const [sort, setSort] = useState<"experiment" | "performance">("experiment");
  const rows = selectExperiments(architecture, metric, sort);
  const axisMax = metric === "loss" ? 0.5 : 1;
  const pairs = architectureOptions.map(({ id, label }) => {
    const [high, low] = selectExperiments(id, "roc_auc", "experiment");
    return { label, high, low };
  });
  const largestGain = experiments.reduce((best, row) =>
    row.gain > best.gain ? row : best,
  );
  const leader = selectExperiments("all", "roc_auc", "performance")[0];

  return (
    <ReportSection
      index={1}
      sources={[
        "Notebooks 06, 07 and 08: validation_comparison.csv, per-stage config.json and summary.json.",
        "Notebook 09, Phase A: all_six_validation.csv preserves the original training-run comparison.",
        "Six-experiment analysis, section 3: learning-rate comparisons and Stage 1 baselines.",
      ]}
    >
      <p>
        The two branches of each architecture started from the same best
        frozen-head checkpoint. The backbone learning rate was the planned
        difference within each pair. Validation ROC-AUC picked the checkpoint,
        and every run peaked at Stage 2 epoch{" "}
        {trainingProtocol.stage2.maxEpochs}.
      </p>
      <Figure
        id="selected-validation"
        number="01"
        title="Validation at the selected checkpoint"
        kind="Original training runs"
        caption="The default view ranks a model's ability to separate fake from real across thresholds. Switch to recall or loss to see why selecting on a different metric could change the order."
      >
        <div className="evaluation-controls">
          <Select
            label="Metric"
            value={metric}
            onChange={setMetric}
            options={trainingMetrics.map((id) => ({
              id,
              label: metricNames[id],
            }))}
          />
          <Select
            label="Architecture"
            value={architecture}
            onChange={setArchitecture}
            options={[
              { id: "all", label: "All architectures" },
              ...architectureOptions,
            ]}
          />
          <Select
            label="Order"
            value={sort}
            onChange={setSort}
            options={[
              { id: "experiment", label: "Experiment ID" },
              { id: "performance", label: "Metric performance" },
            ]}
          />
        </div>
        <p className="evaluation-meta mb-3">
          {metricNames[metric]} ·{" "}
          {metric === "loss" ? "Lower is better" : "Higher is better"} ·
          Validation
        </p>
        <ul className="evaluation-bars">
          {rows.map(({ id, model, architecture, selected, backboneLr }) => {
            const value = selected.val[metric];
            return (
              <li key={id}>
                <div className="evaluation-bar-label">
                  <span>
                    <strong>{id}</strong> {model.name}{" "}
                    <small>{Number(backboneLr).toExponential()}</small>
                    {id === evaluationPolicy.deploymentId && (
                      <small className="text-primary">Deployment</small>
                    )}
                  </span>
                  <span className="evaluation-number">{decimal(value)}</span>
                </div>
                <div className="evaluation-track" aria-hidden="true">
                  <span
                    style={{
                      width: `${(value / axisMax) * 100}%`,
                      background: ink[architecture],
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="evaluation-scale" aria-hidden="true">
          <span>0</span>
          <span>{axisMax / 2}</span>
          <span>{axisMax}</span>
        </div>
      </Figure>
      <div>
        <h3 className="mb-3">The higher rate led all three pairs</h3>
        <p className="mb-4">
          The 1e-4 branch led in validation ROC-AUC at every matched fine-tuning
          epoch. That result applies to the two rates and the training budget we
          tested. E2, for example, caught more validation fakes than E1 under
          the original decision rule, with lower precision.
        </p>
        <DataTable
          caption="Paired backbone learning-rate comparison at the selected checkpoint"
          headers={["Architecture", "1e-4 AUC", "3e-5 AUC", "Difference"]}
          rows={pairs.map(({ label, high, low }) => [
            label,
            decimal(high.selected.val.roc_auc),
            decimal(low.selected.val.roc_auc),
            signed(high.selected.val.roc_auc - low.selected.val.roc_auc),
          ])}
        />
      </div>
      <Figure
        id="baseline-gains"
        number="02"
        title="Gain from the frozen head"
        kind="Validation ROC-AUC"
        caption={`${largestGain.id} made the largest gain (${signed(largestGain.gain)}) from its architecture's lower starting point. ${leader.id} reached the highest endpoint (${decimal(leader.selected.val.roc_auc)}).`}
      >
        <ul className="evaluation-bars">
          {experiments.map((run) => (
            <li key={run.id}>
              <div className="evaluation-bar-label">
                <span>
                  <strong>{run.id}</strong>{" "}
                  <small>
                    {decimal(run.baseline.val.roc_auc)} →{" "}
                    {decimal(run.selected.val.roc_auc)}
                  </small>
                </span>
                <span className="evaluation-number">{signed(run.gain)}</span>
              </div>
              <div className="evaluation-track" aria-hidden="true">
                <span
                  style={{
                    width: `${(run.gain / 0.15) * 100}%`,
                    background: ink[run.architecture],
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
        <div className="evaluation-scale" aria-hidden="true">
          <span>0</span>
          <span>0.075</span>
          <span>0.15</span>
        </div>
      </Figure>
      <TechnicalNote title="All selected validation results and configurations">
        <DataTable
          wide
          caption="Metrics at the ROC-AUC-selected checkpoint from original run reports"
          headers={[
            "Experiment",
            "Backbone LR",
            "Stage 2 epoch",
            ...trainingMetrics.map((key) => metricNames[key]),
          ]}
          rows={experiments.map(
            ({ id, model, backboneLr, bestEpoch, selected }) => [
              `${id} / ${model.name}`,
              Number(backboneLr).toExponential(),
              bestEpoch,
              ...trainingMetrics.map((key) => decimal(selected.val[key])),
            ],
          )}
        />
        <p>
          Stage 1 trained only the binary head for two epochs at{" "}
          {trainingProtocol.stage1.headLr}. Stage 2 partially unfroze each
          backbone and kept the head rate at {trainingProtocol.stage2.headLr}.
          All runs used AdamW, cross-entropy and the same split and augmentation
          recipe. The table uses original argmax predictions. It does not pick a
          different epoch for each metric.
        </p>
      </TechnicalNote>
    </ReportSection>
  );
}
