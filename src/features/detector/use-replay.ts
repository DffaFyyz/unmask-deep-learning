import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

const steps = [
  { phase: "detect", duration: 740 },
  { phase: "isolate", duration: 710 },
  { phase: "crop", duration: 1200 },
] as const;

export type ReplayPhase = (typeof steps)[number]["phase"] | "complete";

// Start at detection for each newly accepted response. Timers describe playback only.
export function useReplay(runId?: number): {
  phase: ReplayPhase;
  skip: () => void;
} {
  const reducedMotion = useReducedMotion();
  const [playhead, setPlayhead] = useState<{ runId: number; index: number }>();
  const index = playhead && playhead.runId === runId ? playhead.index : 0;
  const step = runId !== undefined && !reducedMotion ? steps[index] : undefined;

  useEffect(() => {
    if (runId === undefined || !step) return;
    const timer = window.setTimeout(() => {
      setPlayhead((current) =>
        current?.runId === runId && current.index > index
          ? current
          : { runId, index: index + 1 },
      );
    }, step.duration);
    return () => window.clearTimeout(timer);
  }, [index, runId, step]);

  return {
    phase: step?.phase ?? "complete",
    skip: () => {
      if (runId !== undefined) setPlayhead({ runId, index: steps.length });
    },
  };
}
