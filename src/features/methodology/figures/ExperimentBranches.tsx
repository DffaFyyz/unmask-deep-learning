import { useState } from "react";
import {
  architectures,
  architectureIds,
  evaluationPolicy,
  experimentBranches,
  trainingProtocol,
} from "@/features/research/research-data";
import { Choice, Figure } from "../components/JournalElements";

type Experiment = (typeof experimentBranches)[number];

export function ExperimentBranches() {
  const [selected, setSelected] = useState<Experiment["id"]>("E3");
  const branch =
    experimentBranches.find(({ id }) => id === selected) ??
    experimentBranches[0];
  const winner = selected === evaluationPolicy.deploymentId;
  const threshold = Object.entries(
    evaluationPolicy.validationF1Thresholds,
  ).find(([id]) => id === selected)?.[1];
  return (
    <Figure
      id="branch-figure"
      number="08"
      title="One starting point, two branches"
      kind="Notebooks 06–09 · Completed runs"
      caption="Each row represents a different architecture. Both branches in a row loaded the same verified best Stage 1 weights and started with fresh optimizer state."
    >
      <ol className="space-y-4">
        {architectureIds.map((id) => (
          <li
            key={id}
            className="grid items-center gap-2 sm:grid-cols-[minmax(0,1.05fr)_2rem_minmax(0,1.4fr)]"
          >
            <div>
              <p className="font-medium">{architectures[id].name}</p>
              <p className="font-mono text-xs text-muted-foreground">
                Best Stage 1 checkpoint
              </p>
            </div>
            <svg
              aria-hidden
              viewBox="0 0 32 48"
              className="hidden w-full sm:block"
            >
              <path
                d="M0 24h12m0-15v30m0-30h20m-20 30h20"
                fill="none"
                stroke="var(--input)"
                strokeWidth="2"
              />
            </svg>
            <div className="flex flex-wrap gap-2">
              {experimentBranches
                .filter((run) => run.architecture === id)
                .map((run) => (
                  <Choice
                    key={run.id}
                    selected={run.id === selected}
                    onClick={() => setSelected(run.id)}
                  >
                    {run.id}{" "}
                    <span className="font-mono text-xs">{run.backboneLr}</span>
                  </Choice>
                ))}
            </div>
          </li>
        ))}
      </ol>
      <div aria-live="polite" className="mt-5 border-l-2 border-primary pl-3">
        <p className="font-medium">
          {branch.id} · {architectures[branch.architecture].name}
        </p>
        <p className="mt-1 text-sm">
          Backbone LR {branch.backboneLr}. Head LR{" "}
          {trainingProtocol.stage2.headLr}. Selected at Stage 2 epoch{" "}
          {branch.bestEpoch}.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {winner ? "Chosen for deployment before testing. " : ""}
          {threshold === undefined
            ? "Validation only. No held-out test result was collected for this branch."
            : `Advanced to held-out testing. Secondary threshold locked on validation: ${threshold.toFixed(4)} (rounded).`}
        </p>
      </div>
    </Figure>
  );
}
