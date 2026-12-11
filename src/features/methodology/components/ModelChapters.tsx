import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import {
  facePreparation as face,
  preparedDataset as prepared,
  preparedSplits,
} from "@/features/research/dataset-data";
import {
  architectures,
  evaluationPolicy as policy,
  experimentBranches,
  researchStudy,
  trainingProtocol as training,
} from "@/features/research/research-data";
import { ExperimentBranches } from "../figures/ExperimentBranches";
import { AugmentationComparison, FaceSequence } from "../figures/FaceFigures";
import { ArchitectureExplorer, LayerExplorer } from "../figures/ModelFigures";
import { Chapter, TechnicalNote } from "./JournalElements";
import { formatCount as count } from "../format-count";

export function PreprocessingChapter() {
  const successful =
    prepared.attempted - prepared.noFace - prepared.processingErrors;
  return (
    <Chapter
      index={4}
      lead="The raw images differ in framing, size, and format. Cropping gives every model the same input shape and concentrates the frame on the face. A small or blurry face stays small or blurry in information terms, even after resizing."
      sources={["crops", "manifest", "factory", "trainer"]}
    >
      <FaceSequence />
      <div>
        <h3 className="mb-4">From attempts to retained crops</h3>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
          {[
            { label: "Attempted", value: prepared.attempted },
            { label: "Prepared successfully", value: successful },
            { label: "No face", value: prepared.noFace },
            { label: "Retained", value: prepared.retained },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse gap-1">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-display text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                {count(value)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 max-w-prose text-sm text-muted-foreground">
          Full preparation, all splits including the pilot rows:{" "}
          {prepared.processingErrors} processing errors. The finalizer excluded{" "}
          {prepared.crossSplitCropRowsExcluded} successful rows sharing{" "}
          {prepared.crossSplitJpegHashesBeforeExclusion} JPEG hashes across
          splits. It excluded another {prepared.classBalanceRowsExcluded} rows
          to restore class balance without moving images between splits.
        </p>
      </div>
      <TechnicalNote title="Detector, padding and finalization settings">
        <p>
          CPU YuNet used <code>{face.weightFile}</code>, score threshold{" "}
          {face.scoreThreshold}, non-maximum suppression threshold{" "}
          {face.nmsThreshold}, and top-k {count(face.topK)}. The detection copy
          had a maximum side of {face.detectionMaxSidePx} px with no upscaling.
          Non-maximum suppression removes overlapping detections before the
          largest remaining face is chosen by box area.
        </p>
        <p>
          The crop uses the rounded square side{" "}
          <code>max(width, height) × (1 + 2 × margin)</code>. The pipeline
          clipped the crop to the image and replicated border pixels where
          necessary, then used area interpolation for shrinking and cubic
          interpolation otherwise. It saved RGB JPEG at quality{" "}
          {face.jpegQuality}, subsampling {face.jpegSubsampling} (no chroma
          subsampling).
        </p>
        <p>
          No-face counts were{" "}
          {preparedSplits
            .map(
              (split) => `${count(split.noFace)} ${split.name.toLowerCase()}`,
            )
            .join(", ")}
          . The finalized inventory lists {prepared.shards} TAR shards. A
          largest-face rule can pick the wrong subject in a group photo.
          Cropping and re-encoding can reduce background and format shortcuts,
          but generator, framing, and quality cues can remain.
        </p>
      </TechnicalNote>
      <div>
        <h3 className="mb-3">Vary the training view</h3>
        <p className="max-w-prose">
          The same prepared face can look slightly different on another training
          pass. These variations encourage the classifier to rely less on a
          particular orientation or exposure. Evaluation uses a fixed view so
          comparisons do not depend on random transforms.
        </p>
      </div>
      <AugmentationComparison />
      <TechnicalNote title="Tensor normalization">
        <p>
          For each RGB channel, compute{" "}
          <code>(pixel − mean) / standard deviation</code> after scaling to [0,
          1]. The ImageNet mean is ({training.normalization.mean.join(", ")})
          and the standard deviation is ({training.normalization.std.join(", ")}
          ). These match the pretrained input configuration.
        </p>
      </TechnicalNote>
    </Chapter>
  );
}

export function ArchitecturesChapter() {
  return (
    <Chapter
      index={5}
      lead="Two networks build visual features with convolutions. The third compares image patches through attention. All three see the same size crop and return two scores for the same binary task."
      sources={["factory", "runs", "analysis"]}
    >
      <ArchitectureExplorer />
      <TechnicalNote title="From ImageNet to a two-class head">
        <p>
          The model factory loaded the pinned timm ImageNet weights and then
          replaced the original classifier with a head producing two logits. The
          parameter counts below include that replacement. A frozen weight still
          participates in the forward pass. It simply does not receive optimizer
          updates.
        </p>
        <table className="journal-table text-xs sm:text-sm">
          <caption className="sr-only">
            Total and trainable parameters after replacing the classifier
          </caption>
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">Total</th>
              <th scope="col">Stage 1</th>
              <th scope="col">Stage 2</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(architectures).map((model) => (
              <tr key={model.name}>
                <th scope="row">{model.name}</th>
                <td>{count(model.total)}</td>
                <td>{count(model.trainable[0])}</td>
                <td>{count(model.trainable[1])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TechnicalNote>
    </Chapter>
  );
}

export function TrainingChapter() {
  return (
    <Chapter
      index={6}
      lead="We started with features learned on ImageNet. First the new classifier learned to read those fixed features. Then selected layers could adapt to the face task while the rest of the backbone stayed frozen."
      sources={["factory", "trainer", "runs"]}
    >
      <p className="max-w-prose">
        Updating fewer weights limits how much of the pretrained representation
        can change and avoids some gradient work. Freezing is a compute and
        adaptation choice. Validation remains necessary to see whether those
        choices help on unseen crops.
      </p>
      <LayerExplorer />
      <TechnicalNote title="Objective, optimizer and learning rates">
        <p>
          <code>{training.loss}</code> takes the two raw logits and penalizes
          low probability on the correct class.{" "}
          <code>{training.optimizer}</code> adjusts updates using a running
          estimate of gradient moments, with decoupled weight decay (
          {training.weightDecay}) to discourage excessive weight growth. These
          describe how the recorded choices work. The study did not compare
          optimizers.
        </p>
        <p>
          Stage 1 ran {training.stage1.epochs} epochs at head LR{" "}
          {training.stage1.headLr}. In Stage 2 the head used{" "}
          {training.stage2.headLr}, with a separate optimizer group for the
          backbone LR. Smaller steps can help pretrained features adapt without
          abruptly changing them. Each run used fixed learning rates without a
          scheduler.
        </p>
      </TechnicalNote>
      <TechnicalNote title="Compute, reproducibility and restart behavior">
        <p>
          Runs used {training.hardware}, batches of {training.batchSize}, and{" "}
          {training.loaderWorkers} loader workers per experiment. FP16 autocast
          runs eligible operations in lower precision to reduce memory demand.
          Gradient scaling helps keep small gradients representable. Stage 1 ran
          on one GPU, then two independent Stage 2 processes each used one T4.
          They never pooled memory or synchronized gradients.
        </p>
        <p>
          Seed {training.seed} underlies epoch-seeded ordering and per-row
          training transforms. Epoch summaries include loss, accuracy,
          precision, recall, F1 and ROC-AUC. Training metrics come from
          augmented inputs during optimization. Validation uses a fixed
          checkpoint on unaugmented crops.
        </p>
        <p>
          <code>last.pt</code> records the latest completed epoch, optimizer,
          gradient scaler and random state so a saved run can resume at the next
          epoch. <code>best.pt</code> preserves the checkpoint with the best
          validation ROC-AUC. Keeping both protects progress across Kaggle
          sessions without discarding the selected weights.
        </p>
      </TechnicalNote>
    </Chapter>
  );
}

const deploymentBranch = experimentBranches.find(
  ({ id }) => id === policy.deploymentId,
);

export function ExperimentsChapter() {
  return (
    <Chapter
      index={7}
      lead={`The ${researchStudy.experiments} runs answer a narrow question: how do these three pretrained models compare under the same data protocol and budget, and how does each respond to a different backbone learning rate?`}
      sources={["trainer", "runs", "evaluation", "analysis"]}
    >
      <ExperimentBranches />
      <ol className="space-y-5 sm:space-y-6">
        <li className="grid gap-2 sm:grid-cols-[8rem_1fr] sm:gap-4">
          <h3 className="text-xl">Compare</h3>
          <p className="max-w-prose">
            Within an architecture, vary backbone LR (
            {researchStudy.backboneLearningRates.join(" or ")}). Keep the
            dataset, augmentations, shared starting checkpoint, head LR and
            training budget fixed. Across architectures the weights and
            trainable layers differ too.
          </p>
        </li>
        <li className="grid gap-2 sm:grid-cols-[8rem_1fr] sm:gap-4">
          <h3 className="text-xl">Select</h3>
          <p className="max-w-prose">
            Stage 1 best acts as Stage 2 epoch zero. Replace it only for a
            strict improvement in validation ROC-AUC, which measures how well
            Fake scores rank above Real scores across thresholds. Ties count
            toward patience of {training.stage2.patience}, with at most{" "}
            {training.stage2.maxEpochs} Stage 2 epochs. All six reached that
            limit and selected the final epoch.
          </p>
        </li>
        <li className="grid gap-2 sm:grid-cols-[8rem_1fr] sm:gap-4">
          <h3 className="text-xl">Lock and test</h3>
          <p className="max-w-prose">
            Notebook 09 Phase A reproduced validation scores for{" "}
            {Object.keys(policy.validationF1Thresholds).join(", ")}.{" "}
            {policy.deploymentId} led validation (ROC-AUC{" "}
            {deploymentBranch?.validationRocAuc.toFixed(4)}) and was chosen for
            deployment at {policy.defaultThreshold}. Phase B used the same
            locked configuration on held-out crops. It applied the default and
            validation-F1 thresholds without retuning.
          </p>
        </li>
      </ol>
      <TechnicalNote title="Threshold policy and reproduction discrepancy">
        <p>
          The secondary policy maximizes fake-class F1 on validation, breaking
          ties by distance to {policy.defaultThreshold}, then choosing the lower
          threshold. Evaluation predicts Fake when the Fake score is greater
          than or equal to the threshold. One E5 validation Fake scored exactly{" "}
          {policy.defaultThreshold}: training argmax assigned it Real, while
          Notebook 09 assigned it Fake. The score and ROC-AUC did not change.
        </p>
      </TechnicalNote>
      <div className="max-w-prose space-y-3">
        <h3>What this comparison can tell us</h3>
        <p>
          These runs compare complete model configurations on one prepared split
          at one seed and a fixed epoch budget. They do not isolate convolution
          versus attention, establish averages over repeated trials, or measure
          performance on unseen datasets. The test set measures the locked
          choices under this protocol.
        </p>
      </div>
      <Button asChild variant="outline">
        <Link to={routes.evaluation.path}>
          Go to Evaluation <ArrowRight aria-hidden />
        </Link>
      </Button>
    </Chapter>
  );
}
