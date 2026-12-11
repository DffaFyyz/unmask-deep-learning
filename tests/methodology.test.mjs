import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";
import {
  datasetCategories,
  integrityHistory,
  preparedDataset,
  preparedSplits,
  rawImageCount,
  retainedCount,
} from "../src/features/research/dataset-data.ts";
import {
  connectedGroups,
  duplicateScenarios,
  faceStages,
  groupLinks,
  moveFaceStage,
  simulateSplit,
} from "../src/features/methodology/simulations.ts";

test("duplicate examples distinguish byte identity from visual similarity", () => {
  assert.equal(duplicateScenarios.exact.sameBytes, true);
  assert.equal(duplicateScenarios.similar.sameBytes, false);
  assert.equal(duplicateScenarios.unrelated.sameBytes, false);
  assert.notEqual(
    duplicateScenarios.similar.appearance,
    duplicateScenarios.unrelated.appearance,
  );
});

test("confirming links merges components transitively and clearing links resets the grouping", () => {
  const initial = [["A"], ["B"], ["C"]];
  assert.deepEqual(connectedGroups([]), initial);
  assert.deepEqual(connectedGroups(groupLinks.slice(0, 1)), [
    ["A", "B"],
    ["C"],
  ]);
  assert.deepEqual(connectedGroups(groupLinks), [["A", "B", "C"]]);
  assert.deepEqual(connectedGroups([...groupLinks].reverse()), [
    ["A", "B", "C"],
  ]);
  assert.deepEqual(connectedGroups([]), initial);
});

test("both split modes keep the same images and groups with different assignments", () => {
  const random = simulateSplit("image");
  const grouped = simulateSplit("group");
  const identities = ({ images }) => images.map(({ id, group }) => [id, group]);
  assert.deepEqual(identities(random), identities(grouped));
  assert.equal(new Set(random.images.map(({ id }) => id)).size, 6);
  assert.notDeepEqual(random.images, grouped.images);
  assert.deepEqual(random.crossing, ["A", "B", "C"]);
  assert.deepEqual(grouped.crossing, []);
});

test("preprocessing navigation stays within its ordered steps", () => {
  assert.equal(moveFaceStage(0, -1), 0);
  for (let i = 1; i < faceStages.length; i++) {
    assert.equal(moveFaceStage(i - 1, 1), i);
    assert.equal(moveFaceStage(i, -1), i - 1);
  }
  assert.equal(moveFaceStage(faceStages.length - 1, 1), faceStages.length - 1);
});

test("dataset categories and crop version totals reconcile", () => {
  assert.equal(new Set(datasetCategories.map(({ id }) => id)).size, 4);
  assert.deepEqual(
    datasetCategories.map(({ label }) => label),
    [0, 1, 1, 1],
  );
  assert.equal(
    rawImageCount,
    integrityHistory.uniqueOriginalHashes +
      integrityHistory.redundantOriginalRows,
  );
  assert.equal(
    preparedDataset.attempted,
    preparedDataset.noFace +
      preparedDataset.processingErrors +
      preparedDataset.crossSplitCropRowsExcluded +
      preparedDataset.classBalanceRowsExcluded +
      preparedDataset.retained,
  );
  for (const split of preparedSplits) {
    assert.equal(split.retained.wiki * 2, retainedCount(split));
    assert.ok(split.retainedGroups <= split.attemptedGroups);
  }
  assert.equal(
    preparedSplits.reduce((sum, split) => sum + split.targetGroupPercent, 0),
    100,
  );
  assert.notDeepEqual(
    integrityHistory.exploratorySplitCounts,
    preparedSplits.map(({ attempted }) => attempted),
  );
});

test("branch settings, trainable counts and Home research data stay consistent", async () => {
  const vite = await createServer({
    envDir: false,
    server: { middlewareMode: true, watch: null, ws: false },
  });
  try {
    const {
      architectures,
      experimentBranches,
      evaluationPolicy,
      researchStudy,
      trainingProtocol,
    } = await vite.ssrLoadModule("/src/features/research/research-data.ts");
    for (const [id, model] of Object.entries(architectures)) {
      const runs = experimentBranches.filter(
        ({ architecture }) => architecture === id,
      );
      assert.deepEqual(
        runs.map(({ backboneLr }) => backboneLr),
        researchStudy.backboneLearningRates,
      );
      assert.ok(
        runs.every(
          ({ bestEpoch }) => bestEpoch === trainingProtocol.stage2.maxEpochs,
        ),
      );
      assert.ok(
        model.trainable[0] < model.trainable[1] &&
          model.trainable[1] <= model.total,
      );
      assert.ok(
        Object.hasOwn(
          evaluationPolicy.validationF1Thresholds,
          runs.toSorted((a, b) => b.validationRocAuc - a.validationRocAuc)[0]
            .id,
        ),
      );
    }
    assert.equal(experimentBranches.length, researchStudy.experiments);
    const selected = experimentBranches.toSorted(
      (a, b) => b.validationRocAuc - a.validationRocAuc,
    )[0];
    assert.equal(selected.id, researchStudy.deployment.experiment);
    assert.equal(
      architectures[selected.architecture],
      researchStudy.deployment.architecture,
    );
    assert.equal(
      evaluationPolicy.defaultThreshold,
      researchStudy.deployment.threshold,
    );
    assert.equal(
      retainedCount(preparedSplits[2]),
      researchStudy.deployment.test.samples,
    );
  } finally {
    await vite.close();
  }
});
