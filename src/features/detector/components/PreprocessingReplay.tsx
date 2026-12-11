import { Check, Crop, ScanFace, Scaling } from "lucide-react";
import type { AnalysisResult } from "../analysis-contract";
import type { ReplayPhase } from "../use-replay";

export function PreprocessingReplay({
  phase,
  result,
}: {
  phase: Exclude<ReplayPhase, "complete">;
  result: AnalysisResult;
}) {
  const { faceDetector, input } = result.model;
  const steps = [
    {
      phase: "detect",
      label: "Detect face",
      description: `${faceDetector} face box`,
      Icon: ScanFace,
    },
    {
      phase: "isolate",
      label: "Isolate face crop",
      description: "Extract the crop region",
      Icon: Crop,
    },
    {
      phase: "crop",
      label: "Prepare model input",
      description: `${input.width} × ${input.height} ${input.channels === 3 ? "RGB" : `× ${input.channels}`}`,
      Icon: Scaling,
    },
  ];
  const activeStep = steps.findIndex((step) => step.phase === phase);

  return (
    <div>
      <h2 id="replay-title" className="text-2xl">
        Preprocessing replay
      </h2>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {result.simulated
          ? "Simulated outputs"
          : "Playback of returned outputs"}
      </p>
      <ol aria-labelledby="replay-title" className="mt-5">
        {steps.map(({ phase: id, label, description, Icon }, index) => {
          const completed = index < activeStep;
          const active = index === activeStep;
          return (
            <li
              key={id}
              aria-current={active ? "step" : undefined}
              data-complete={completed}
              className="group relative grid grid-cols-[2rem_1fr] items-start gap-3 pb-3.5 last:pb-0 after:absolute after:top-8 after:bottom-0 after:left-[calc(1rem-0.5px)] after:border-l last:after:hidden data-[complete=true]:after:border-primary/35"
            >
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-md border bg-background text-muted-foreground group-aria-[current=step]:border-primary/50 group-aria-[current=step]:bg-primary/10 group-aria-[current=step]:text-primary group-data-[complete=true]:text-foreground"
              >
                {completed ? (
                  <Check className="size-4" />
                ) : (
                  <Icon className="size-4 transition-transform duration-(--motion-fast) ease-(--motion-ease) motion-safe:group-aria-[current=step]:scale-110" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-sm leading-5 font-medium text-muted-foreground group-aria-[current=step]:text-primary group-data-[complete=true]:text-foreground">
                  {label}
                  {completed && <span className="sr-only"> (completed)</span>}
                </p>
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {description}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
