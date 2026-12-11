import { lazy, Suspense, useMemo, useState } from "react";
import {
  Choices,
  Figure,
} from "@/features/methodology/components/JournalElements";
import { evaluationPolicy } from "@/features/research/research-data";
import testPoints from "@/features/research/evaluation/curves-test.json";
import {
  decodeCurve,
  type CurveKind,
} from "@/features/research/evaluation/curves";
import {
  evaluationData,
  experiments,
  representatives,
  type Representative,
  type Split,
} from "@/features/research/evaluation/data";
import {
  count,
  decimal,
  ink,
  percent,
  representativeOptions,
  splitOptions,
} from "../report";
import { Legend, Plot } from "./Plot";
import { DataTable, Select } from "./ReportElements";

type Encoded = Record<Representative, string>;
type SplitPlotProps = { kind: CurveKind };

const ValidationCurve = lazy(async () => {
  const { default: encoded } =
    await import("@/features/research/evaluation/curves-val.json");
  return {
    default: ({ kind }: SplitPlotProps) => (
      <CurvePlot split="val" kind={kind} encoded={encoded} />
    ),
  };
});

export function RankingCurves() {
  const [kind, setKind] = useState<CurveKind>("roc");
  const [split, setSplit] = useState<Split>("test");
  return (
    <Figure
      id="ranking-curves"
      number="06"
      title="Ranking across operating points"
      kind="Exported ROC and PR curves"
      caption={
        kind === "roc"
          ? "ROC compares fake recall with the fraction of real crops flagged. ROC-AUC summarizes score ordering across thresholds, which is why it served as the checkpoint and model selection metric."
          : "Precision–recall shows how many flags are correct as fake recall changes. Average precision weights each observed precision by the increase in recall. It is not the trapezoidal area under the displayed line."
      }
    >
      <div className="evaluation-controls">
        <Choices
          label="Ranking curve"
          options={[
            { id: "roc", label: "ROC" },
            { id: "pr", label: "Precision–recall" },
          ]}
          value={kind}
          onChange={setKind}
        />
        <Select
          label="Split"
          value={split}
          onChange={setSplit}
          options={splitOptions}
        />
      </div>
      <Suspense
        fallback={
          <p role="status" className="evaluation-curve-loading">
            Loading exported curve points…
          </p>
        }
      >
        {split === "test" ? (
          <CurvePlot key={kind} split="test" kind={kind} encoded={testPoints} />
        ) : (
          <ValidationCurve key={kind} kind={kind} />
        )}
      </Suspense>
    </Figure>
  );
}

function CurvePlot({
  split,
  kind,
  encoded,
}: SplitPlotProps & { split: Split; encoded: Encoded }) {
  const [model, setModel] = useState<Representative>(
    evaluationPolicy.deploymentId,
  );
  const [hidden, setHidden] = useState<Representative[]>([]);
  const [index, setIndex] = useState<number>();
  const isRoc = kind === "roc";
  const curves = useMemo(
    () =>
      representatives.map((id, order) => {
        const { operating, ranking } =
          evaluationData.evaluation[split].models[id];
        const { tn, fp, fn, tp } = operating.default.matrix;
        const experiment = experiments.find((run) => run.id === id)!;
        const points = decodeCurve(encoded[id], kind, fn + tp, tn + fp);
        const operatingIndex = points.reduce((best, point, current) => {
          const previous = points[best];
          if (kind === "roc")
            return point.x <= 0.05 && point.y >= previous.y ? current : best;
          return Math.abs(point.x - 0.95) < Math.abs(previous.x - 0.95)
            ? current
            : best;
        }, 0);
        return {
          id,
          points,
          operatingIndex,
          label: `${id} / ${experiment.model.name} (${decimal(kind === "roc" ? ranking.roc_auc : ranking.average_precision)})`,
          color: ink[experiment.architecture],
          dash: order === 0 ? "7 4" : order === 2 ? "2 4" : undefined,
        };
      }),
    [split, kind, encoded],
  );

  const visible = curves.filter(({ id }) => !hidden.includes(id));
  const inspected = curves.find(({ id }) => id === model)!;
  const selected = index ?? inspected.operatingIndex;
  const point = inspected.points[selected];
  const { tn, fp, fn, tp } =
    evaluationData.evaluation[split].models[model].operating.default.matrix;
  const prevalence = (tp + fn) / (tn + fp + fn + tp);
  const xLabel = isRoc ? "False-positive rate" : "Fake recall";
  const yLabel = isRoc ? "True-positive rate (fake recall)" : "Fake precision";
  const pointLabel = `${model}: ${xLabel} ${percent(point.x)}, ${yLabel} ${percent(point.y)}`;

  function toggle(id: Representative) {
    if (hidden.includes(id)) {
      setHidden(hidden.filter((item) => item !== id));
    } else {
      setHidden([...hidden, id]);
      if (model === id) {
        setModel(visible.find((item) => item.id !== id)!.id);
        setIndex(undefined);
      }
    }
  }

  return (
    <>
      <fieldset className="evaluation-toggles mb-3">
        <legend>Visible models</legend>
        {curves.map(({ id }) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={!hidden.includes(id)}
              disabled={visible.length === 1 && visible[0].id === id}
              onChange={() => toggle(id)}
            />{" "}
            {id}
          </label>
        ))}
      </fieldset>
      <Legend traces={visible} />
      <Plot
        traces={visible}
        selected={point}
        tooltip={[
          model,
          `${xLabel}: ${percent(point.x)}`,
          `${yLabel}: ${percent(point.y)}`,
        ]}
        xLabel={xLabel}
        yLabel={yLabel}
        reference={isRoc ? "diagonal" : prevalence}
        description={`${isRoc ? "ROC" : "Precision–recall"} curves on ${split === "val" ? "validation" : "held-out test"}. Use the point inspector to read exported coordinates.`}
        onInspect={(cursor, ratio) => {
          let closest = 0;
          let distance = Infinity;
          for (const [position, sample] of inspected.points.entries()) {
            const candidate =
              ((sample.x - cursor.x) * ratio) ** 2 + (sample.y - cursor.y) ** 2;
            if (candidate < distance) {
              closest = position;
              distance = candidate;
            }
          }
          setIndex(closest);
        }}
      />
      <div className="evaluation-inspector">
        <div className="evaluation-controls mb-1">
          <Select
            label="Inspect model"
            value={model}
            onChange={(id) => {
              setModel(id);
              setIndex(undefined);
            }}
            options={representativeOptions.filter(
              ({ id }) => !hidden.includes(id),
            )}
          />
          <button
            type="button"
            className="evaluation-text-button"
            onClick={() => setIndex(undefined)}
          >
            {isRoc
              ? "Go to best recall at ≤5% FPR"
              : "Go to point nearest 95% recall"}
          </button>
        </div>
        <label>
          Inspect saved point{" "}
          <span className="evaluation-number">
            {count(selected + 1)} / {count(inspected.points.length)}
          </span>
          <input
            type="range"
            min={0}
            max={inspected.points.length - 1}
            value={selected}
            aria-valuetext={pointLabel}
            onChange={(event) => setIndex(event.target.valueAsNumber)}
          />
        </label>
        <p>{pointLabel}</p>
      </div>
      <p className="evaluation-meta mt-3">
        {isRoc
          ? "Dotted diagonal: no discrimination."
          : `Dotted baseline: ${percent(prevalence, 0)} fake prevalence in this split.`}{" "}
        The plot uses all exported coordinates.
      </p>
      <div className="mt-5">
        <h4 className="mb-2 text-base">
          {isRoc
            ? "Recall at a 5% false-positive-rate ceiling"
            : "Precision near 95% recall"}
        </h4>
        <DataTable
          caption="Descriptive points on the saved curves"
          headers={["Run", xLabel, yLabel]}
          rows={curves.map(({ id, operatingIndex, points }) => [
            id,
            percent(points[operatingIndex].x),
            percent(points[operatingIndex].y),
          ])}
        />
        <p className="evaluation-meta mt-2">
          These are descriptive readings from the saved points. They do not
          select a new deployment threshold.
        </p>
      </div>
    </>
  );
}
