import { useMemo, useState, type ReactNode } from "react";
import {
  Figure,
  TechnicalNote,
} from "@/features/methodology/components/JournalElements";
import { datasetCategories } from "@/features/research/dataset-data";
import { evaluationPolicy } from "@/features/research/research-data";
import {
  evaluationData,
  populatedBins,
  representatives,
  threshold,
  type Policy,
  type Representative,
  type Split,
} from "@/features/research/evaluation/data";
import {
  count,
  decimal,
  ink,
  percent,
  policyOptions,
  representativeOptions,
  splitOptions,
} from "../report";
import { Plot } from "./Plot";
import { RankingCurves } from "./RankingCurves";
import { DataTable, ReportSection, Select } from "./ReportElements";

function Calibration() {
  const [model, setModel] = useState<Representative>(
    evaluationPolicy.deploymentId,
  );
  const [split, setSplit] = useState<Split>("test");
  const controls = (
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
    </div>
  );
  return (
    <ReliabilityPlot
      key={`${model}-${split}`}
      model={model}
      split={split}
      controls={controls}
    />
  );
}

function ReliabilityPlot({
  model,
  split,
  controls,
}: {
  model: Representative;
  split: Split;
  controls: ReactNode;
}) {
  const result = evaluationData.evaluation[split].models[model];
  const bins = useMemo(() => populatedBins(result.bins), [result.bins]);
  const [inspected, setInspected] = useState(0);
  const bin = bins[inspected];
  const interval = ({ lower, upper }: { lower: number; upper: number }) =>
    `${lower.toFixed(1)}–${upper.toFixed(1)}`;
  const points = result.bins.map((row) =>
    row.count && row.mean !== null && row.observed !== null
      ? { x: row.mean, y: row.observed }
      : null,
  );
  return (
    <div className="evaluation-figure-stack">
      <Figure
        id="reliability"
        number="07"
        title="Does the score match the observed frequency?"
        kind="Reliability diagram"
        caption="E3 had the lowest test Brier score and binned calibration error of the three. Its lowest bin still averaged a fake score of 0.0089 while 3.34% of those crops were fake. Treat the Detector's score as a model output, not proof of authenticity or a calibrated probability for a new upload."
      >
        {controls}
        <dl className="evaluation-readout mb-4">
          <div>
            <dt>Brier score</dt>
            <dd>{decimal(result.ranking.brier_score)}</dd>
          </div>
          <div>
            <dt>Expected Calibration Error</dt>
            <dd>{decimal(result.ranking.ece)}</dd>
          </div>
        </dl>
        <Plot
          description={`Reliability diagram for ${model} on ${split}. The diagonal represents ideal calibration.`}
          xLabel="Mean predicted fake probability"
          yLabel="Observed fake frequency"
          reference="diagonal"
          traces={[
            { label: model, points, color: ink.efficientNet, dots: true },
          ]}
          selected={{ x: bin.mean, y: bin.observed }}
          tooltip={[
            `Score bin: ${interval(bin)} · ${count(bin.count)} crops`,
            `Mean: ${percent(bin.mean)} · observed: ${percent(bin.observed)}`,
          ]}
          onInspect={({ x }) => {
            setInspected(
              bins.reduce(
                (best, row, index) =>
                  Math.abs(row.mean - x) < Math.abs(bins[best].mean - x)
                    ? index
                    : best,
                0,
              ),
            );
          }}
        />
        <div className="evaluation-inspector">
          <Select
            label="Inspect populated bin"
            value={String(inspected)}
            onChange={(value) => setInspected(Number(value))}
            options={bins.map((row, index) => ({
              id: String(index),
              label: interval(row),
            }))}
          />
          <p className="mt-2">
            {count(bin.count)} crops · mean score {percent(bin.mean)} · observed
            fake frequency {percent(bin.observed)}
          </p>
        </div>
      </Figure>
      <TechnicalNote title="Calibration bins and definitions">
        <p>
          The diagonal represents ideal calibration. Brier score is the mean
          squared error of the fake score against the binary label. ECE is the
          count-weighted absolute difference between mean score and observed
          frequency over {evaluationData.lock.calibrationBins} equal-width bins.
          Bins include their lower edge and exclude their upper edge, except the
          last bin includes 1.0. Empty bins have no measured point. No
          calibrator was fitted.
        </p>
        <DataTable
          caption="Reliability bin counts and observed frequencies"
          headers={["Score bin", "Crops", "Mean score", "Fake frequency"]}
          rows={result.bins.map((row) => [
            interval(row),
            count(row.count),
            row.mean === null ? "Not measured" : percent(row.mean),
            row.observed === null ? "Not measured" : percent(row.observed),
          ])}
        />
      </TechnicalNote>
    </div>
  );
}

function Categories() {
  const [model, setModel] = useState<Representative>(
    evaluationPolicy.deploymentId,
  );
  const [split, setSplit] = useState<Split>("test");
  const [policy, setPolicy] = useState<Policy>("default");
  const { categories } =
    evaluationData.evaluation[split].models[model].operating[policy];
  const rows = datasetCategories.map((category) => ({
    ...category,
    ...categories[category.id],
  }));
  const hardest = rows
    .filter(({ label }) => label === 1)
    .reduce((lowest, row) =>
      row.correct / row.samples < lowest.correct / lowest.samples
        ? row
        : lowest,
    );
  return (
    <Figure
      id="category-results"
      number="08"
      title="Performance by source category"
      kind="Retained crops"
      caption="At 0.5, Text-to-Image had the highest fake recall for all three representatives on both splits. E1 missed 272 of 1,470 InsightFace test crops. Source categories differ in observed performance, but the comparison does not identify a causal feature."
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
        Threshold {threshold(model, policy).toFixed(4)} · Lowest fake recall:{" "}
        {hardest.name} ({percent(hardest.correct / hardest.samples)})
      </p>
      <ul className="evaluation-bars">
        {rows.map(({ name, label, correct, samples }) => (
          <li key={name}>
            <div className="evaluation-bar-label">
              <span>
                <strong>{name}</strong>{" "}
                <small>{label === 0 ? "Specificity" : "Fake recall"}</small>
              </span>
              <span className="evaluation-number">
                {percent(correct / samples)}
              </span>
            </div>
            <div className="evaluation-track" aria-hidden="true">
              <span
                style={{
                  width: percent(correct / samples, 6),
                  background:
                    label === 0 ? "var(--success)" : "var(--destructive)",
                }}
              />
            </div>
            <p className="evaluation-meta">
              {count(correct)} / {count(samples)} correct ·{" "}
              {count(samples - correct)}{" "}
              {label === 0 ? "false alarms" : "misses"}
            </p>
          </li>
        ))}
      </ul>
      <div className="evaluation-scale" aria-hidden="true">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </div>
    </Figure>
  );
}

function FailurePattern() {
  const [split, setSplit] = useState<Split>("test");
  const { models, sharedErrors } = evaluationData.evaluation[split];
  const shared = Object.values(sharedErrors).reduce(
    (total, value) => total + value,
    0,
  );
  return (
    <div className="evaluation-errors">
      <h3>When the models get it wrong</h3>
      <p>
        Even extreme scores can be wrong. The highest fake score assigned to a
        real crop and the lowest assigned to a fake crop are shown below. Both
        columns report the fake score, including for crops classified as Real.
      </p>
      <div className="evaluation-controls">
        <Select
          label="Split"
          value={split}
          onChange={setSplit}
          options={splitOptions}
        />
      </div>
      <DataTable
        caption="Most extreme wrong decisions per model at 0.5"
        headers={[
          "Run",
          "False positive: fake score",
          "False negative: fake score",
        ]}
        rows={representatives.map((id) => [
          id,
          models[id].extremeFakeScores.FP.toPrecision(7),
          models[id].extremeFakeScores.FN.toExponential(5),
        ])}
      />
      <p>
        <strong>
          {count(shared)} crops were misclassified by all three models at 0.5.
        </strong>{" "}
        This includes {count(sharedErrors.wiki)} Wiki false alarms and{" "}
        {count(shared - sharedErrors.wiki)} fake misses:{" "}
        {count(sharedErrors.inpainting)} Inpainting,{" "}
        {count(sharedErrors.insight)} InsightFace and{" "}
        {count(sharedErrors.text2img)} Text-to-Image.
      </p>
      <TechnicalNote title="What the selected examples can tell us">
        <p>
          The project reviewed 10 false positives and 10 false negatives per
          model and split. Each set includes five of the most confident errors
          and five spread through the rest of the ranked errors. The E3 test
          review noted profile or monochrome Wiki portraits, a crop dominated by
          background, and soft or partly occluded fake crops. Where recognition
          of the face itself is difficult, a label inherited from the source
          image may poorly describe the selected crop.
        </p>
        <p>
          These deliberately selected examples cannot estimate how common those
          characteristics are among errors. They also cannot show which pixels
          drove a prediction. Public redistribution rights for the images were
          not verified, so the report presents aggregate statistics and scores
          without photographs or image identifiers.
        </p>
      </TechnicalNote>
    </div>
  );
}

export function PerformanceAnalysis() {
  return (
    <ReportSection
      index={5}
      sources={[
        "Notebook 09, both phases: E1/E3/E5 ROC and PR point CSVs and the metric tables (ROC-AUC and average precision).",
        "Notebook 09, both phases: val/test calibration bins and category metrics. See the evaluator for binning and metric definitions.",
        "Notebook 09, both phases: saved predictions, error tables and internal contact sheets. Six-experiment analysis, section 4, interprets the documented examples.",
      ]}
    >
      <p>
        A single score can hide distinct patterns. The curves below separate
        ranking from classification at a fixed threshold. The later figures show
        whether scores match observed frequencies, and where errors concentrate
        by source.
      </p>
      <RankingCurves />
      <Calibration />
      <p>
        Calibration is measured on these balanced splits. A similar score can
        correspond to a different outcome frequency when the source mixture or
        prevalence changes. High accuracy cannot resolve that uncertainty.
      </p>
      <Categories />
      <FailurePattern />
    </ReportSection>
  );
}
