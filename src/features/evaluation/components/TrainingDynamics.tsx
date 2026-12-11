import { useState, type ReactNode } from "react";
import {
  Choices,
  Figure,
  TechnicalNote,
} from "@/features/methodology/components/JournalElements";
import {
  architectures,
  evaluationPolicy,
  trainingProtocol,
  type ArchitectureId,
} from "@/features/research/research-data";
import {
  experiments,
  learningHistory,
  type ExperimentId,
  type Metric,
} from "@/features/research/evaluation/data";
import {
  decimal,
  ink,
  metricNames,
  signed,
  trainingMetrics,
  architectureOptions,
  modelOptions,
} from "../report";
import { Legend, Plot, type Trace } from "./Plot";
import { DataTable, ReportSection, Select } from "./ReportElements";

type Mode = "individual" | "pair";
const seriesOptions = [
  { id: "val", label: "Fixed validation" },
  { id: "train", label: "Online training" },
] as const;
const seriesInk = { train: ink.resnet, val: ink.efficientNet };
const deployment = experiments.find(
  ({ id }) => id === evaluationPolicy.deploymentId,
)!;

function LearningExplorer() {
  const [mode, setMode] = useState<Mode>("individual");
  const [experiment, setExperiment] = useState<ExperimentId>(deployment.id);
  const [architecture, setArchitecture] = useState<ArchitectureId>(
    deployment.architecture,
  );
  const [metric, setMetric] = useState<Metric>("roc_auc");
  const controls = (
    <>
      <Choices
        label="Learning curve view"
        value={mode}
        onChange={setMode}
        options={[
          { id: "individual", label: "Individual run" },
          { id: "pair", label: "Learning-rate pair" },
        ]}
      />
      <div className="evaluation-controls">
        {mode === "individual" ? (
          <Select
            label="Experiment"
            value={experiment}
            onChange={setExperiment}
            options={modelOptions}
          />
        ) : (
          <Select
            label="Architecture"
            value={architecture}
            onChange={setArchitecture}
            options={architectureOptions}
          />
        )}
        <Select
          label="Metric"
          value={metric}
          onChange={setMetric}
          options={trainingMetrics.map((id) => ({
            id,
            label: metricNames[id],
          }))}
        />
      </div>
    </>
  );
  return mode === "individual" ? (
    <LearningPlot
      key={experiment}
      ids={[experiment]}
      metric={metric}
      controls={controls}
    />
  ) : (
    <LearningPlot
      key={architecture}
      ids={experiments
        .filter((run) => run.architecture === architecture)
        .map(({ id }) => id)}
      metric={metric}
      controls={controls}
      paired
    />
  );
}

function LearningPlot({
  ids,
  metric,
  controls,
  paired = false,
}: {
  ids: ExperimentId[];
  metric: Metric;
  controls: ReactNode;
  paired?: boolean;
}) {
  const [series, setSeries] = useState<"train" | "val">("val");
  const [hidden, setHidden] = useState<ExperimentId[]>([]);
  const histories = ids.map((id) => learningHistory(id, !paired));
  const [position, setPosition] = useState(histories[0].length - 1);
  const selected = histories[0][position];
  const traces: Trace[] = [];
  const columns: {
    label: string;
    history: (typeof histories)[number];
    series: "train" | "val";
  }[] = [];
  const epochLabel = (row: typeof selected) =>
    `Stage ${row.stage}, epoch ${row.epoch}`;

  for (const [index, id] of ids.entries()) {
    if (hidden.includes(id)) continue;
    const run = experiments.find((item) => item.id === id)!;
    const history = histories[index];
    for (const key of paired ? [series] : (["train", "val"] as const)) {
      const label = paired
        ? `${id} / ${Number(run.backboneLr).toExponential()}`
        : key === "train"
          ? "Online training"
          : "Fixed validation";
      const points = history.map((row) =>
        row[key] ? { x: row.x, y: row[key][metric] } : null,
      );
      traces.push({
        label,
        points,
        color: paired && index === 1 ? "var(--foreground)" : seriesInk[key],
        dash: (paired ? index === 1 : key === "train") ? "6 4" : undefined,
        dots: true,
        mark:
          key === "val"
            ? (points[history.findIndex((row) => row.selected)] ?? undefined)
            : undefined,
      });
      columns.push({ label, history, series: key });
    }
  }
  const run = experiments.find(({ id }) => id === ids[0])!;
  const furthest = histories[0].at(-1)!.x;
  const maxLoss = Math.max(
    ...traces.flatMap(({ points }) => points.map((point) => point?.y ?? 0)),
  );
  const yMax =
    metric === "loss" ? Math.max(0.2, Math.ceil(maxLoss * 5) / 5) : 1;
  const readout = columns.map(({ label, history, series }) => ({
    label,
    value: history[position][series]
      ? decimal(history[position][series][metric])
      : "Not measured",
  }));
  return (
    <div className="evaluation-figure-stack">
      <Figure
        id="learning-curves"
        number="03"
        title="Learning curve explorer"
        kind="Per-epoch exports"
        caption="On the validation traces, squares mark checkpoints selected by validation ROC-AUC. The paired view starts at Stage 2 epoch 0, where both branches evaluated their common Stage 1 parent."
      >
        {controls}
        {paired && (
          <div className="evaluation-controls">
            <Select
              label="Measurement"
              value={series}
              onChange={setSeries}
              options={seriesOptions}
            />
            <fieldset className="evaluation-toggles">
              <legend>Visible branches</legend>
              {ids.map((id) => (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={!hidden.includes(id)}
                    disabled={
                      !hidden.includes(id) && hidden.length === ids.length - 1
                    }
                    onChange={() =>
                      setHidden((previous) =>
                        previous.includes(id)
                          ? previous.filter((item) => item !== id)
                          : [...previous, id],
                      )
                    }
                  />{" "}
                  {id}
                </label>
              ))}
            </fieldset>
          </div>
        )}
        <p className="evaluation-meta">
          {architectures[run.architecture].name} ·{" "}
          {paired
            ? "Shared parent at epoch 0"
            : `Stage 1: head LR ${trainingProtocol.stage1.headLr} · Stage 2: backbone LR ${Number(run.backboneLr).toExponential()}`}
        </p>
        <Legend traces={traces} />
        <Plot
          description={`${metricNames[metric]} learning curves for ${ids.join(" and ")}. Use the epoch inspector for exact values.`}
          xLabel={
            paired ? "Stage 2 epoch" : "Stage 1 epochs 1–2 / Stage 2 epochs 0–6"
          }
          yLabel={metricNames[metric]}
          traces={traces}
          xMin={paired ? 0 : 1}
          xMax={furthest}
          yMax={yMax}
          xTicks={histories[0].map(({ x, epoch }) => ({
            value: x,
            label: String(epoch),
          }))}
          cursor={selected.x}
          boundary={paired ? undefined : trainingProtocol.stage1.epochs + 0.5}
          tooltip={[
            epochLabel(selected),
            ...readout.map(({ label, value }) => `${label}: ${value}`),
          ]}
          onInspect={({ x }) => setPosition(Math.round(x) - (paired ? 0 : 1))}
        />
        <div className="evaluation-inspector">
          <label>
            Inspect epoch
            <input
              type="range"
              min={0}
              max={histories[0].length - 1}
              value={position}
              aria-valuetext={`${epochLabel(selected)}. ${readout.map(({ label, value }) => `${label}: ${value}`).join(". ")}`}
              onChange={(event) => setPosition(event.target.valueAsNumber)}
            />
          </label>
          <button
            type="button"
            className="evaluation-text-button"
            onClick={() =>
              setPosition(
                histories[0].findIndex(
                  (row) => row.stage === 2 && row.epoch === 4,
                ),
              )
            }
          >
            Jump to Stage 2 epoch 4
          </button>
          <p>
            <strong>{epochLabel(selected)}</strong>
            {selected.selected
              ? " · Selected checkpoint"
              : selected.epoch === 0
                ? " · Shared parent; no training pass"
                : ""}
          </p>
          <dl className="evaluation-readout">
            {readout.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Figure>
      <TechnicalNote title="Epoch data for the visible series">
        <DataTable
          caption={`${metricNames[metric]} by stage and epoch`}
          headers={["Epoch", ...columns.map(({ label }) => label)]}
          rows={histories[0].map((row, index) => [
            epochLabel(row),
            ...columns.map(({ history, series }) =>
              history[index][series]
                ? decimal(history[index][series][metric])
                : "Not measured",
            ),
          ])}
        />
      </TechnicalNote>
    </div>
  );
}

export function TrainingDynamics() {
  const before = deployment.stage2.find(({ epoch }) => epoch === 3)!.val;
  const after = deployment.stage2.find(({ epoch }) => epoch === 4)!.val;
  return (
    <ReportSection
      index={2}
      sources={[
        "Notebooks 06, 07 and 08: combined_metrics.csv and per-stage metrics.csv, config.json and summary.json.",
        "Shared training pipeline: online train metrics, validation passes and strict ROC-AUC checkpoint selection.",
        "Six-experiment analysis, sections 2 and 3: learning curves, epoch 4 and late train–validation differences.",
      ]}
    >
      <p>
        The frozen backbones provided useful features after two head-only
        epochs. Partial fine-tuning improved validation ROC-AUC in the first
        epoch of every branch. The first two points in an individual view are
        the shared head-only run for that architecture.
      </p>
      <LearningExplorer />
      <aside className="evaluation-finding">
        <h3>Epoch 4: ranking held up better than recall</h3>
        <p>
          From Stage 2 epoch 3 to 4, validation loss rose and fake recall fell
          in all six runs, while precision rose. In E3, recall went from{" "}
          {decimal(before.recall)} to {decimal(after.recall)} and loss from{" "}
          {decimal(before.loss)} to {decimal(after.loss)}. ROC-AUC moved by just{" "}
          {signed(after.roc_auc - before.roc_auc)}. E4 and E5 even improved in
          ROC-AUC. The logs cannot tell us why the shift occurred across
          branches.
        </p>
      </aside>
      <p>
        ROC-AUC rewards the order of scores. Cross-entropy penalizes assigning a
        low score to the true label, and recall depends on where the decision
        boundary falls. A model can rank crops nearly as well while assigning
        worse probabilities or missing more fakes at the same boundary.
      </p>
      <TechnicalNote title="What the curves say about overfitting and convergence">
        <p>
          Late in training, online training loss kept falling while validation
          loss fluctuated. E1 and E5, for example, had lower validation loss at
          Stage 2 epoch 3 than at their selected epoch 6. E3 gained little
          validation ROC-AUC after epoch 3 even as its online training fit
          improved. This divergence warrants caution about confidence, but does
          not show sustained deterioration in validation ranking.
        </p>
        <p>
          The comparison is descriptive: training metrics were collected on
          augmented images while weights were changing. Validation used fixed
          checkpoints and no random augmentation. All branches reached the
          six-epoch cap without early stopping, and each ended with its best
          validation ROC-AUC. Late gains differed across runs. A single seed and
          six fine-tuning epochs cannot establish convergence or predict what
          longer runs would do.
        </p>
      </TechnicalNote>
    </ReportSection>
  );
}
