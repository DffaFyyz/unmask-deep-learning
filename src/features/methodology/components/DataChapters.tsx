import { ArrowDown, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { routes } from "@/config/routes";
import {
  datasetUrl,
  integrityHistory as audit,
  preparedDataset as prepared,
  preparedSplits,
  retainedCount,
  rawImageCount,
  rawImageAudit,
} from "@/features/research/dataset-data";
import { chapters } from "../chapters";
import { DatasetExplorer } from "../figures/DatasetExplorer";
import { DuplicateComparison, GroupMerging } from "../figures/IntegrityFigures";
import { SplitComparison } from "../figures/SplitComparison";
import { Chapter, Figure, TechnicalNote } from "./JournalElements";
import { formatCount as count } from "../format-count";

const pipeline = [
  {
    chapter: 1,
    action: "Read the archives",
    result: "Inventory and provenance",
  },
  {
    chapter: 2,
    action: "Check relationships",
    result: "Exact and near matches",
  },
  {
    chapter: 3,
    action: "Assign whole groups",
    result: "Train, validation and test",
  },
  { chapter: 4, action: "Prepare the face", result: "Standardized RGB crops" },
  {
    chapter: 5,
    action: "Choose model families",
    result: "Two CNNs and a transformer",
  },
  {
    chapter: 6,
    action: "Train in stages",
    result: "Head-only training, then fine-tuning",
  },
  {
    chapter: 7,
    action: "Branch and select",
    result: "Six runs, selection on validation",
  },
] as const;

export function OverviewChapter() {
  return (
    <Chapter
      index={0}
      lead="Unmask asks whether a face in a still image is real, synthetic, or manipulated, with the last two sharing the Fake label. The study compares three pretrained architectures on the same prepared dataset."
      sources={["analysis", "evaluation"]}
    >
      <Figure
        id="pipeline-figure"
        number="01"
        title="Follow the study"
        kind="Research workflow"
        caption="The test set was used after the representatives and thresholds were locked. The selected E3 checkpoint was exported for Unmask."
      >
        <ol className="space-y-0.5">
          {pipeline.map(({ chapter, action, result }) => (
            <li key={chapter}>
              <a
                href={`#${chapters[chapter].id}`}
                className="group grid min-h-12 grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-2 py-2 text-sm sm:grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)]"
              >
                <ArrowDown
                  aria-hidden
                  className="row-span-2 size-4 text-primary sm:row-span-1"
                />
                <span className="font-medium group-hover:text-primary">
                  {action}
                </span>
                <span className="col-start-2 text-xs text-muted-foreground sm:col-start-auto">
                  {result}
                </span>
              </a>
            </li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <Link
            to={routes.evaluation.path}
            className="inline-flex min-h-11 items-center gap-2 text-primary hover:underline"
          >
            Held-out evaluation <ArrowRight aria-hidden className="size-4" />
          </Link>
          <Link
            to={routes.detector.path}
            className="inline-flex min-h-11 items-center gap-2 text-primary hover:underline"
          >
            Unmask Detector <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </Figure>
    </Chapter>
  );
}

export function DatasetChapter() {
  return (
    <Chapter
      index={1}
      lead="The raw archives were useful precisely because they were different. That difference also gave a classifier an easy shortcut: it could learn which archive an image resembled rather than whether its face was manipulated."
      sources={["exploration", "publisher"]}
    >
      <p className="max-w-prose">
        We started with{" "}
        <a
          href={datasetUrl}
          className="text-primary underline underline-offset-4"
        >
          OpenRL's DeepFakeFace
        </a>
        . Notebook 01 inventoried {count(rawImageCount)} files by archive, path,
        dimensions, and encoding. The real archive had{" "}
        {count(rawImageAudit.wikiUniqueDimensions)} distinct image dimensions.
        All three fake archives used {rawImageAudit.generatedImageSidePx} ×{" "}
        {rawImageAudit.generatedImageSidePx} RGB JPEGs. That mismatch is one
        reason we standardized the model inputs.
      </p>
      <DatasetExplorer />
      <TechnicalNote title="Read the manifest and source keys">
        <p>
          One row in <code>dff_full_manifest.csv</code> identifies one archive
          member. <code>relative_path</code> is the shared source key,{" "}
          <code>category</code> is the archive class of origin, and{" "}
          <code>label</code> is the binary target. <code>group_id</code> ties
          related records together. <code>archive</code> and{" "}
          <code>zip_member</code> locate the bytes.
        </p>
        <p>
          The publisher's <code>wiki.pickle</code> metadata covered every Wiki
          path in the archive. Notebook 01 grouped reciprocal partner paths when
          both were present. Across the Wiki paths, this produced{" "}
          {count(audit.initialGroups)} groups: {count(audit.singletonGroups)}{" "}
          with one Wiki path and {count(audit.pairedGroups)} with two. Each
          path's four archive entries inherited the group. The metadata keys and
          paths are grouping evidence, not verified person identities or proof
          that each synthetic image visually derives from the same-named
          original.
        </p>
      </TechnicalNote>
    </Chapter>
  );
}

export function IntegrityChapter() {
  return (
    <Chapter
      index={2}
      lead="A new filename can hide an old image. If related photos land on both sides of a split, a model can appear to handle unseen data while recognizing content it saw during training."
      sources={["exploration", "historicalIntegrity", "recovery", "manifest"]}
    >
      <p className="max-w-prose">
        We started with the source groups, then checked the original bytes with
        SHA-256. This catches identical files even under different paths.
        Perceptual hashing compares coarse visual structure, so it can flag a
        resized or recompressed copy that the byte check misses.
      </p>
      <DuplicateComparison />
      <GroupMerging />
      <div className="max-w-prose space-y-3">
        <h3>What the early audit found</h3>
        <p>
          Notebook 02 found {count(audit.uniqueOriginalHashes)} unique original
          hashes. {count(audit.implicatedOriginalRows)} Wiki records belonged to
          repeated-hash sets, with {count(audit.redundantOriginalRows)}{" "}
          redundant copies after keeping one per hash. The group count went from{" "}
          {count(audit.initialGroups)} to {count(audit.afterExactGroups)} after
          exact linking, then to {count(audit.afterHistoricalNearGroups)} after
          the historical perceptual review.
        </p>
        <p>
          The historical scan flagged {audit.historicalCandidates} cross-split
          pairs among {count(audit.uniqueRealImages)} unique Wiki images. Manual
          review confirmed {audit.confirmed}. The rejected pair showed different
          cycling photographs, despite a small hash distance. These are
          exploratory findings, before the split used for full face preparation.
        </p>
      </div>
      <TechnicalNote title="How the candidate search and merges worked">
        <p>
          Notebook 02 compared {audit.perceptualBits}-bit pHashes by Hamming
          distance, the number of differing bits. Five bands narrowed the
          search: at distance {audit.candidateDistance} or less, at least one
          band must match. A candidate required visual confirmation. The
          metadata recovery notebook widened the scan to all unique Wiki pairs
          before assigning partitions, and checked that confirmed matches stayed
          together.
        </p>
        <p>
          For exact matches, the audit connected every group sharing a hash
          before dropping duplicate rows. It found {audit.crossGroupExactSets}{" "}
          exact-hash sets spanning original groups. Confirmed near matches
          linked groups without deleting the near-duplicate photos. Union-find
          tracks the connected components so that a relationship through a third
          group still keeps the whole component together.
        </p>
        <p>
          The local finalization exports contain retained group and hash fields,
          but no final pair-review sheet for an independent repeat of the
          near-duplicate audit. The early candidate totals are not a tally for
          that later review.
        </p>
      </TechnicalNote>
    </Chapter>
  );
}

const attemptedGroups = preparedSplits.reduce(
  (total, split) => total + split.attemptedGroups,
  0,
);

export function SplittingChapter() {
  return (
    <Chapter
      index={3}
      lead="The training split fits weights. Validation chooses checkpoints and operating thresholds. The test split answers a different question: how the locked choices perform on held-out images."
      sources={["historicalIntegrity", "recovery", "crops", "manifest"]}
    >
      <p className="max-w-prose">
        If a training image has a close relative in validation or test, a high
        score can partly reflect familiarity. We assigned whole source groups
        together, then balanced Real and Fake within each partition. That closes
        known paths for leakage, while identities or lookalikes outside the
        recorded links can still recur.
      </p>
      <SplitComparison />
      <div>
        <h3>What went into the runs</h3>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          {prepared.version}. The splitting target applies to groups. The actual
          image shares below use the {count(prepared.retained)} retained crops
          as their denominator.
        </p>
        <table className="journal-table mt-3 text-xs sm:text-sm">
          <caption className="sr-only">
            Final crop counts by class, with group split targets and actual crop
            shares
          </caption>
          <thead>
            <tr>
              <th scope="col">Split</th>
              <th scope="col">Target</th>
              <th scope="col">Real</th>
              <th scope="col">Fake</th>
              <th scope="col">Crops</th>
              <th scope="col">Share</th>
            </tr>
          </thead>
          <tbody>
            {preparedSplits.map((split) => {
              const total = retainedCount(split);
              return (
                <tr key={split.id}>
                  <th scope="row">{split.name}</th>
                  <td>{split.targetGroupPercent}%</td>
                  <td>{count(split.retained.wiki)}</td>
                  <td>{count(total - split.retained.wiki)}</td>
                  <td>{count(total)}</td>
                  <td>{((100 * total) / prepared.retained).toFixed(1)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <TechnicalNote title="Split algorithm and group counts">
        <p>
          <code>GroupShuffleSplit</code> used seed {prepared.splitSeed} for both
          passes. It split the groups represented in the unique Wiki rows into a
          training pool and a remainder, then divided the remainder evenly. Fake
          candidates inherited their group assignments and were sampled within
          each split to match the real count, spread as evenly as possible
          across the three fake categories before face preparation.
        </p>
        <p>
          Exploratory Notebook 02's post-review split also totaled{" "}
          {count(prepared.attempted)}, but its train, validation, and test
          counts were {audit.exploratorySplitCounts.map(count).join(" / ")}. Use
          the following records, aggregated from Notebook 03's finalization
          exports, for the split actually prepared and used.
        </p>
        <table className="journal-table text-xs sm:text-sm">
          <caption className="sr-only">
            Groups represented before and after finalization
          </caption>
          <thead>
            <tr>
              <th scope="col">Split</th>
              <th scope="col">Attempted files</th>
              <th scope="col">Groups attempted</th>
              <th scope="col">Groups retained</th>
            </tr>
          </thead>
          <tbody>
            {preparedSplits.map((split) => (
              <tr key={split.id}>
                <th scope="row">{split.name}</th>
                <td>{count(split.attempted)}</td>
                <td>{count(split.attemptedGroups)}</td>
                <td>{count(split.retainedGroups)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          The attempted records represent {count(attemptedGroups)} distinct
          groups. The retained manifest had {prepared.retainedGroupOverlap}{" "}
          overlapping group IDs, {prepared.retainedSourceHashOverlap}{" "}
          overlapping original SHA-256 values, and{" "}
          {prepared.retainedJpegHashOverlap} overlapping JPEG hashes across
          splits. The attempt log also had no group or original hash overlap.
          These checks do not establish identity-disjointness or rule out
          visually similar fakes.
        </p>
      </TechnicalNote>
      <TechnicalNote title="Retained fake categories by split">
        <table className="journal-table text-xs sm:text-sm">
          <caption className="sr-only">
            Retained fake crops by category and split
          </caption>
          <thead>
            <tr>
              <th scope="col">Split</th>
              <th scope="col">Inpainting</th>
              <th scope="col">InsightFace</th>
              <th scope="col">Text-to-Image</th>
            </tr>
          </thead>
          <tbody>
            {preparedSplits.map((split) => (
              <tr key={split.id}>
                <th scope="row">{split.name}</th>
                <td>{count(split.retained.inpainting)}</td>
                <td>{count(split.retained.insight)}</td>
                <td>{count(split.retained.text2img)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TechnicalNote>
    </Chapter>
  );
}
