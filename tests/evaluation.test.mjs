import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { text } from "node:stream/consumers";
import { after, before, test } from "node:test";
import { createElement } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createServer } from "vite";
import valCurves from "../src/features/research/evaluation/curves-val.json" with { type: "json" };
import testCurves from "../src/features/research/evaluation/curves-test.json" with { type: "json" };
import { decodeCurve } from "../src/features/research/evaluation/curves.ts";
import {
  preparedSplits,
  retainedCount,
} from "../src/features/research/dataset-data.ts";

let vite;
let report;
let shared;

before(async () => {
  vite = await createServer({
    envDir: false,
    server: { middlewareMode: true, watch: null, ws: false },
  });
  report = await vite.ssrLoadModule(
    "/src/features/research/evaluation/data.ts",
  );
  shared = await vite.ssrLoadModule("/src/features/research/research-data.ts");
});

after(async () => {
  await vite?.close();
});

function near(actual, expected, tolerance = 1e-12) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} differs from ${expected}`,
  );
}

test("all runs can be filtered and sorted using the selected checkpoint's metric", () => {
  const { selectExperiments } = report;
  assert.deepEqual(
    selectExperiments("all", "roc_auc", "experiment").map(({ id }) => id),
    ["E1", "E2", "E3", "E4", "E5", "E6"],
  );
  assert.deepEqual(
    selectExperiments("resnet", "recall", "performance").map(({ id }) => id),
    ["E2", "E1"],
  );
  assert.deepEqual(
    selectExperiments("efficientNet", "loss", "performance").map(
      ({ id }) => id,
    ),
    ["E3", "E4"],
  );
  assert.equal(
    selectExperiments("all", "roc_auc", "performance")[0].id,
    shared.evaluationPolicy.deploymentId,
  );
  for (const experiment of report.experiments) {
    near(experiment.selected.val.roc_auc, experiment.validationRocAuc);
    assert.ok(experiment.gain > 0);
  }
});

test("learning curves share one Stage 1 per pair and preserve untrained epoch zero", () => {
  for (const [index, experiment] of report.experiments.entries()) {
    const individual = report.learningHistory(experiment.id);
    const paired = report.learningHistory(experiment.id, false);
    assert.deepEqual(
      individual.map(({ stage, epoch, x }) => [stage, epoch, x]),
      [
        [1, 1, 1],
        [1, 2, 2],
        [2, 0, 3],
        [2, 1, 4],
        [2, 2, 5],
        [2, 3, 6],
        [2, 4, 7],
        [2, 5, 8],
        [2, 6, 9],
      ],
    );
    assert.deepEqual(
      paired.map(({ x }) => x),
      [0, 1, 2, 3, 4, 5, 6],
    );
    assert.equal(paired[0].train, null);
    for (const [key, value] of Object.entries(paired[0].val))
      near(value, experiment.baseline.val[key]);
    assert.deepEqual(
      individual
        .filter(({ selected }) => selected)
        .map(({ stage, epoch }) => [stage, epoch]),
      [[2, experiment.bestEpoch]],
    );
    const sibling = report.learningHistory(report.experiments[index ^ 1].id);
    assert.deepEqual(sibling.slice(0, 3), individual.slice(0, 3));
    assert.ok(paired[4].val.loss > paired[3].val.loss);
    assert.ok(paired[4].val.recall < paired[3].val.recall);
  }
});

test("the two frozen policies reproduce all confusion metrics and category denominators", () => {
  const { evaluationData, representatives, classification, threshold } = report;
  const { deploymentId, defaultThreshold, validationF1Thresholds } =
    shared.evaluationPolicy;
  assert.deepEqual(evaluationData.lock.deployment, {
    experiment: deploymentId,
    policy: "default",
    threshold: defaultThreshold,
  });
  assert.deepEqual(
    evaluationData.lock.validationF1Thresholds,
    validationF1Thresholds,
  );
  assert.equal(
    evaluationData.lock.sha256,
    "a5397c17548d1f586e31e443f81aff5c969dc55a52e33289da668ef5516a20a4",
  );
  for (const split of preparedSplits.slice(1)) {
    for (const id of representatives) {
      assert.equal(threshold(id, "default"), defaultThreshold);
      assert.equal(threshold(id, "validation_f1"), validationF1Thresholds[id]);
      const evaluation = report.finalResult(id, split.id);
      for (const { matrix, metrics, categories } of Object.values(
        evaluation.operating,
      )) {
        const { tn, fp, fn, tp } = matrix;
        assert.equal(tn + fp + fn + tp, retainedCount(split));
        assert.equal(tn + fp, split.retained.wiki);
        for (const [metric, value] of Object.entries(classification(matrix)))
          near(value, metrics[metric]);
        assert.equal(categories.wiki.correct, tn);
        let correct = 0;
        for (const [category, expected] of Object.entries(split.retained)) {
          assert.equal(categories[category].samples, expected);
          assert.ok(categories[category].correct <= expected);
          correct += categories[category].correct;
        }
        assert.equal(correct, tn + tp);
      }
    }
  }
  const deployment = report.finalResult(deploymentId, "test");
  assert.deepEqual(deployment.operating.default.matrix, {
    tn: 4169,
    fp: 242,
    fn: 304,
    tp: 4107,
  });
  near(deployment.ranking.roc_auc, shared.researchStudy.deployment.test.rocAuc);
  near(
    deployment.operating.default.metrics.accuracy,
    shared.researchStudy.deployment.test.accuracy,
  );
  near(
    deployment.operating.default.metrics.f1,
    shared.researchStudy.deployment.test.fakeF1,
  );
});

test("only representatives have final metrics and E5's training and reproduced values remain distinct", () => {
  for (const id of ["E2", "E4", "E6"]) {
    assert.equal(report.finalResult(id, "test"), undefined);
    assert.equal(report.finalResult(id, "val"), undefined);
  }
  const original = report.experiments.find(({ id }) => id === "E5").selected
    .val;
  const reproduced = report.finalResult("E5", "val");
  near(reproduced.ranking.roc_auc, original.roc_auc);
  near(reproduced.operating.default.metrics.recall - original.recall, 1 / 4394);
  const comparison = report.splitComparison("E3", "default", "recall");
  near(
    comparison.validation,
    report.finalResult("E3", "val").operating.default.metrics.recall,
  );
  near(comparison.test, 4107 / 4411);
  near(comparison.difference, comparison.test - comparison.validation);
  for (const id of report.representatives) {
    for (const key of [
      "roc_auc",
      "average_precision",
      "cross_entropy",
      "brier_score",
      "ece",
    ]) {
      assert.deepEqual(
        report.splitComparison(id, "default", key),
        report.splitComparison(id, "validation_f1", key),
      );
    }
  }
  assert.ok(
    report.splitComparison("E5", "validation_f1", "recall").test <
      report.splitComparison("E5", "default", "recall").test,
  );
});

test("curve coordinates reproduce the saved areas and calibration counts and ECE reconcile", () => {
  for (const [split, encoded] of [
    ["val", valCurves],
    ["test", testCurves],
  ]) {
    for (const id of report.representatives) {
      const { ranking, bins, operating } = report.finalResult(id, split);
      const { tn, fp, fn, tp } = operating.default.matrix;
      const roc = decodeCurve(encoded[id], "roc", fn + tp, tn + fp);
      const pr = decodeCurve(encoded[id], "pr", fn + tp, tn + fp);
      assert.deepEqual(roc[0], { x: 0, y: 0 });
      assert.deepEqual(roc.at(-1), { x: 1, y: 1 });
      assert.deepEqual(pr[0], { x: 1, y: 0.5 });
      assert.deepEqual(pr.at(-1), { x: 0, y: 1 });
      const auc = roc
        .slice(1)
        .reduce(
          (sum, point, index) =>
            sum + ((point.x - roc[index].x) * (point.y + roc[index].y)) / 2,
          0,
        );
      const ap = pr
        .slice(1)
        .reduce(
          (sum, point, index) => sum + (pr[index].x - point.x) * pr[index].y,
          0,
        );
      near(auc, ranking.roc_auc);
      near(ap, ranking.average_precision);
      assert.equal(bins.length, 10);
      assert.equal(
        bins.reduce((sum, bin) => sum + bin.count, 0),
        tn + fp + fn + tp,
      );
      const ece =
        report
          .populatedBins(bins)
          .reduce(
            (sum, bin) => sum + bin.count * Math.abs(bin.mean - bin.observed),
            0,
          ) /
        (tn + fp + fn + tp);
      near(ece, ranking.ece, 1e-7);
      const empty = {
        lower: 0,
        upper: 0.1,
        count: 0,
        mean: null,
        observed: null,
      };
      assert.deepEqual(
        report.populatedBins([empty, ...bins]),
        report.populatedBins(bins),
      );
    }
  }
});

async function render(Page, url) {
  return new Promise((resolve, reject) => {
    const { pipe } = renderToPipeableStream(
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(
          MemoryRouter,
          { initialEntries: [url] },
          createElement(Page),
        ),
      ),
      {
        onAllReady() {
          const output = new PassThrough();
          text(output).then(resolve, reject);
          pipe(output);
        },
        onError: reject,
      },
    );
  });
}

test("terminal rendering keeps all report sections, accessible explorers and existing pages", async () => {
  const { EvaluationPage } = await vite.ssrLoadModule(
    "/src/pages/EvaluationPage.tsx",
  );
  const html = await render(EvaluationPage, "/evaluation#decision-threshold");
  for (const id of [
    "evaluation-overview",
    "experiment-comparison",
    "training-dynamics",
    "held-out-evaluation",
    "decision-threshold",
    "performance-analysis",
    "research-findings",
  ]) {
    assert.ok(html.includes(`id="${id}"`));
    assert.ok(html.includes(`href="#${id}"`));
  }
  for (const copy of [
    "93.81%",
    "0.9844",
    "8,822",
    "Learning curve explorer",
    "Predicted Real",
    "Inspect saved point",
    "Brier score",
    "When the models get it wrong",
    "Open the Detector",
  ]) {
    assert.ok(html.includes(copy), copy);
  }
  assert.equal((html.match(/<figure\b/g) ?? []).length, 8);
  assert.doesNotMatch(html, /relative_path|<img\b|GPU memory|throughput/);
  for (const [name, path, mark] of [
    ["HomePage", "/", "Facial image forensics"],
    ["DetectorPage", "/detect", "Detector"],
    ["MethodologyPage", "/methodology", "Behind the prediction."],
  ]) {
    const module = await vite.ssrLoadModule(`/src/pages/${name}.tsx`);
    const markup = await render(module[name], path);
    assert.ok(markup.includes(mark), name);
    assert.ok(!markup.includes("Beyond the numbers."), name);
  }
});
