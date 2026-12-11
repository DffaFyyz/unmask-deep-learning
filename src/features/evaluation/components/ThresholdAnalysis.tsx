import { useState } from "react";
import {
  Figure,
  TechnicalNote,
} from "@/features/methodology/components/JournalElements";
import { evaluationPolicy } from "@/features/research/research-data";
import {
  classification,
  evaluationData,
  threshold,
  type Matrix,
  type Policy,
  type Representative,
  type Split,
} from "@/features/research/evaluation/data";
import {
  classificationMetrics,
  count,
  metricNames,
  percent,
  signed,
  policyOptions,
  representativeOptions,
  splitOptions,
} from "../report";
import { DataTable, ReportSection, Select } from "./ReportElements";

const cells = {
  tn: {
    label: "True negatives",
    explanation: "Real crops correctly classified as Real.",
  },
  fp: {
    label: "False positives",
    explanation: "Real crops incorrectly flagged as Fake.",
  },
  fn: {
    label: "False negatives",
    explanation: "Fake crops incorrectly classified as Real.",
  },
  tp: {
    label: "True positives",
    explanation: "Fake crops correctly detected as Fake.",
  },
};

function ConfusionMatrix({ matrix }: { matrix: Matrix }) {
  const [inspected, setInspected] = useState<keyof Matrix>("fp");
  const [hovered, setHovered] = useState<keyof Matrix>();
  const active = hovered ?? inspected;
  const rows = [
    { name: "Real", keys: ["tn", "fp"] },
    { name: "Fake", keys: ["fn", "tp"] },
  ] as const;
  return (
    <div>
      <table className="evaluation-matrix">
        <caption>Actual class by predicted class</caption>
        <thead>
          <tr>
            <td />
            <th scope="col" className="text-success">
              Predicted Real
            </th>
            <th scope="col" className="text-destructive">
              Predicted Fake
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, keys }) => (
            <tr key={name}>
              <th
                scope="row"
                className={
                  name === "Real" ? "text-success" : "text-destructive"
                }
              >
                Actual {name}
              </th>
              {keys.map((key) => (
                <td key={key}>
                  <button
                    type="button"
                    aria-pressed={inspected === key}
                    data-active={active === key}
                    data-error={key === "fp" || key === "fn"}
                    onPointerEnter={() => setHovered(key)}
                    onPointerLeave={() => setHovered(undefined)}
                    onFocus={() => setInspected(key)}
                    onClick={() => setInspected(key)}
                  >
                    <span>{count(matrix[key])}</span>
                    {cells[key].label}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="evaluation-meta mt-2">
        {cells[active].label}: {cells[active].explanation}
      </p>
    </div>
  );
}

export function ThresholdAnalysis() {
  const [model, setModel] = useState<Representative>(
    evaluationPolicy.deploymentId,
  );
  const [split, setSplit] = useState<Split>("test");
  const [policy, setPolicy] = useState<Policy>("default");
  const { operating } = evaluationData.evaluation[split].models[model];
  const { matrix } = operating[policy];
  const base = classification(operating.default.matrix);
  const secondary = classification(operating.validation_f1.matrix);
  const metrics = policy === "default" ? base : secondary;
  const fpChange =
    operating.validation_f1.matrix.fp - operating.default.matrix.fp;
  const tpChange =
    operating.validation_f1.matrix.tp - operating.default.matrix.tp;
  const frozen = threshold(model, "validation_f1");
  const defaultValue = threshold(model, "default");
  return (
    <ReportSection
      index={4}
      sources={[
        "Notebook 09, Phase A: evaluation_config.json, val_metrics.csv and saved validation predictions.",
        "Notebook 09, Phase B: test_metrics.csv, saved test predictions and deployment_config.json.",
        "Six-experiment analysis, section 4: frozen operating thresholds and error trade-offs.",
      ]}
    >
      <p>
        Fake is the positive class. A crop is classified as Fake when its fake
        score meets or exceeds the threshold. Lowering that line can catch more
        fakes while flagging more real crops. Raising it can do the reverse.
      </p>
      <Figure
        id="confusion-matrix"
        number="05"
        title="Inspect the classification decisions"
        kind="Two frozen policies"
        caption="Both policies classify the same scores. Only the labels and the resulting confusion counts change. ROC-AUC, average precision, cross-entropy, Brier score and ECE are unchanged."
      >
        <div className="evaluation-controls">
          <Select
            label="Model"
            value={model}
            onChange={setModel}
            options={representativeOptions}
          />
          <Select
            label="Split"
            value={split}
            onChange={setSplit}
            options={splitOptions}
          />
          <Select
            label="Threshold policy"
            value={policy}
            onChange={setPolicy}
            options={policyOptions}
          />
        </div>
        <p className="evaluation-meta mb-3">
          Threshold <code>{threshold(model, policy)}</code> ·{" "}
          {count(Object.values(matrix).reduce((sum, value) => sum + value, 0))}{" "}
          crops
        </p>
        <div className="evaluation-matrix-layout">
          <ConfusionMatrix matrix={matrix} />
          <dl className="evaluation-readout evaluation-matrix-metrics">
            {classificationMetrics.map((key) => (
              <div key={key}>
                <dt>{metricNames[key]}</dt>
                <dd>{percent(metrics[key])}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-7">
          <h4 className="mb-2 text-lg">What the secondary threshold changes</h4>
          <p className="mb-3 text-sm text-muted-foreground">
            For {model} on {split === "val" ? "validation" : "test"}, moving{" "}
            {frozen < defaultValue ? "down" : "up"} from {defaultValue} to{" "}
            {frozen.toFixed(4)} yields{" "}
            <strong>
              {count(Math.abs(tpChange))} {tpChange < 0 ? "fewer" : "more"}{" "}
              fakes detected
            </strong>{" "}
            and{" "}
            <strong>
              {count(Math.abs(fpChange))} {fpChange < 0 ? "fewer" : "more"}{" "}
              false alarms
            </strong>
            .
          </p>
          <DataTable
            caption="Comparison of the two frozen policies on the selected split"
            headers={["Metric", "Default", "Val. F1", "Change (pp)"]}
            rows={classificationMetrics.map((key) => [
              metricNames[key],
              percent(base[key]),
              percent(secondary[key]),
              signed(100 * (secondary[key] - base[key]), 2),
            ])}
          />
        </div>
      </Figure>
      <h3>Why deployment stays at 0.5</h3>
      <p>
        E3's lower threshold added 80 detections and 74 false alarms on
        validation, for a small Fake F1 gain from 0.9404 to 0.9421. The approval
        retained 0.5 before seeing test, preserving the higher validation
        specificity. On test the secondary threshold found 67 more fakes and
        raised 98 more false alarms. Its lower test F1 is a result of the frozen
        comparison, not a reason used at approval.
      </p>
      <TechnicalNote title="How the secondary policy was frozen">
        <p>
          Phase A chose each model's maximum Fake F1 on validation. Ties went to
          the threshold closest to 0.5, then to the lower one. Phase B reused
          the exact thresholds. The interface switches between exported
          confusion counts for these two policies. Display rounding never
          changes the decisions.
        </p>
      </TechnicalNote>
    </ReportSection>
  );
}
