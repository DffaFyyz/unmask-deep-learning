import { useRef } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { ChapterNavigation } from "@/features/methodology/components/ChapterNavigation";
import {
  evaluationData,
  experiments,
  threshold,
} from "@/features/research/evaluation/data";
import {
  evaluationPolicy,
  researchStudy,
} from "@/features/research/research-data";
import { researchSources } from "@/features/research/research-sources";
import { count, decimal, percent, sections } from "../report";
import { ExperimentComparison } from "./ExperimentComparison";
import { HeldOutEvaluation } from "./HeldOutEvaluation";
import { PerformanceAnalysis } from "./PerformanceAnalysis";
import { ReportSection } from "./ReportElements";
import { ThresholdAnalysis } from "./ThresholdAnalysis";
import { TrainingDynamics } from "./TrainingDynamics";
import "@/features/methodology/journal.css";
import "../evaluation.css";

const deploymentId = evaluationPolicy.deploymentId;
const deployment = experiments.find(({ id }) => id === deploymentId)!;
const test = evaluationData.evaluation.test.models[deploymentId];
const { metrics, matrix } = test.operating.default;

function Overview() {
  return (
    <ReportSection
      index={0}
      sources={[
        `${researchSources.runs.title}: selected original validation checkpoints.`,
        `${researchSources.evaluation.title}: approved model and threshold in the Phase A configuration and Phase B deployment configuration.`,
        "Notebook 09, Phase B: test_metrics.csv, E3 default row. Finalized dataset audit: retained test count.",
      ]}
    >
      <p>
        <strong>
          {deployment.model.name} ({deploymentId})
        </strong>{" "}
        led the original validation comparison at{" "}
        {decimal(deployment.selected.val.roc_auc)} ROC-AUC. We chose it for
        deployment and approved its {threshold(deploymentId, "default")}{" "}
        threshold before evaluating the held-out split.
      </p>
      <div className="evaluation-result">
        <div className="evaluation-result-primary">
          <p className="evaluation-meta">Held-out test accuracy</p>
          <p className="evaluation-result-number">
            {percent(metrics.accuracy)}
          </p>
          <p className="evaluation-meta">
            {count(researchStudy.deployment.test.samples)} crops · threshold{" "}
            {threshold(deploymentId, "default")}
          </p>
        </div>
        <dl className="evaluation-readout evaluation-result-metrics">
          <div>
            <dt>ROC-AUC</dt>
            <dd>{decimal(test.ranking.roc_auc)}</dd>
          </div>
          <div>
            <dt>Fake F1</dt>
            <dd>{decimal(metrics.f1)}</dd>
          </div>
          <div>
            <dt>Fake precision</dt>
            <dd>{percent(metrics.precision)}</dd>
          </div>
          <div>
            <dt>Fake recall</dt>
            <dd>{percent(metrics.recall)}</dd>
          </div>
        </dl>
      </div>
      <p>
        At that threshold, E3 flagged {count(matrix.fp)} real crops and missed{" "}
        {count(matrix.fn)} fakes. These are results on retained DeepFakeFace
        face crops under this protocol. They do not estimate how often the
        Detector will be right on arbitrary uploads.
      </p>
    </ReportSection>
  );
}

function Findings() {
  return (
    <ReportSection
      index={6}
      sources={[
        `${researchSources.analysis.title}: sections 4, 5 and 6 cover the locked comparison and limits of the evidence.`,
        "Finalized dataset audit and Notebook 03: crop retention, source and crop hash exclusions, and face selection.",
        "Notebook 09: locked scores, precision–recall curves, calibration and category evaluations.",
      ]}
    >
      <div className="evaluation-findings">
        <h3>What the evidence supports</h3>
        <p>
          All six branches improved on their frozen-head parent in validation
          ROC-AUC. The higher backbone rate won each pair within this budget.
          DeiT-Tiny E5 gained the most from unfreezing, while E3 finished
          highest. On held-out DeepFakeFace crops, E3 kept a ROC-AUC of{" "}
          {decimal(test.ranking.roc_auc)}.
        </p>
        <p>
          The practical choices are more specific than the ranking. At 0.5 on
          test, E1 raised fewer real-image false alarms than E3 but missed more
          fakes. The secondary thresholds moved down for E1 and E3 and up for
          E5. Text-to-Image had the highest fake recall at 0.5 for each
          representative, so a single average can hide differences by source.
        </p>
      </div>
      <div className="evaluation-findings">
        <h3>Where the evidence stops</h3>
        <ul>
          <li>
            <strong>One dataset.</strong> There is no external validation,
            unseen-generator study, demographic subgroup analysis, or field
            evaluation. Precision depends on prevalence, and calibration on a
            balanced benchmark may not transfer to new populations.
          </li>
          <li>
            <strong>One seed and a short training budget.</strong> There are no
            run-to-run uncertainty estimates. Pretraining, parameter counts and
            fine-tuned layers differed across architectures, so the comparison
            cannot establish that CNNs are universally better than Vision
            Transformers.
          </li>
          <li>
            <strong>Known duplicates were addressed.</strong> Grouping source
            pairs and confirmed duplicates plus auditing source and crop hashes
            reduced known leakage. It did not establish identity disjointness or
            find every possible near-duplicate.
          </li>
          <li>
            <strong>Only retained crops were scored.</strong> Largest-face
            selection can miss the manipulated face or fail to detect a face at
            all. Standardizing output format does not erase preexisting
            compression, blur, framing or background differences. Whether the
            models relied on those potential shortcuts was not tested.
          </li>
        </ul>
      </div>
      <div className="evaluation-findings">
        <h3>What to test next</h3>
        <p>
          External datasets and held-out generators would test transfer.
          Repeating runs across seeds and larger training budgets would help
          separate learning-rate effects from run-to-run variation. Controlled
          changes to crop selection, padding, compression and framing could test
          shortcut hypotheses. A larger error audit and calibration study at
          realistic prevalence would help characterize outcomes on new images.
        </p>
      </div>
      <div className="evaluation-finding">
        <h3>From the report to the Detector</h3>
        <p>
          See how Unmask presents a model response. Read Real or Fake as a
          classification with uncertainty, never as a verdict on authenticity.
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link to={routes.detector.path}>
            Open the Detector <ArrowUpRight aria-hidden />
          </Link>
        </Button>
      </div>
    </ReportSection>
  );
}

export function EvaluationReport() {
  const article = useRef<HTMLElement>(null);
  return (
    <div className="evaluation-report">
      <header className="evaluation-cover">
        <div>
          <p className="evaluation-meta text-primary!">
            Unmask experiment report
          </p>
          <h1 id="page-title" className="mt-3">
            Beyond the numbers.
          </h1>
          <p className="mt-4 max-w-[44ch] text-lg text-muted-foreground">
            How the models learned, why we chose E3, and what the held-out
            deepfake results can tell us.
          </p>
        </div>
        <div className="evaluation-cover-index">
          <p className="evaluation-meta">DeepFakeFace / still images</p>
          <p className="mt-1 font-display text-xl">
            Six runs. One locked decision.
          </p>
          <a
            className="evaluation-text-button mt-2 inline-flex items-center gap-2"
            href="#evaluation-overview"
          >
            Read the report <ArrowDown aria-hidden className="size-4" />
          </a>
        </div>
      </header>
      <div className="journal-layout grid items-start">
        <ChapterNavigation
          article={article}
          chapters={sections}
          label="Evaluation report sections"
        />
        <article
          ref={article}
          className="min-w-0"
          aria-label="Unmask experiment report"
        >
          <Overview />
          <ExperimentComparison />
          <TrainingDynamics />
          <HeldOutEvaluation />
          <ThresholdAnalysis />
          <PerformanceAnalysis />
          <Findings />
        </article>
      </div>
    </div>
  );
}
