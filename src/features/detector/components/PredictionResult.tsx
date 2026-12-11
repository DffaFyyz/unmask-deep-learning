import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import type { AnalysisResult } from "../analysis-contract";
import { TechnicalDetails } from "./TechnicalDetails";

const percent = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 1,
});

export function PredictionResult({ result }: { result: AnalysisResult }) {
  const reducedMotion = useReducedMotion();
  const { prediction } = result;
  return (
    <m.section
      aria-labelledby="prediction-title"
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.22 }}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div>
          <p aria-hidden="true" className="text-xs text-muted-foreground">
            Predicted class
          </p>
          <h2 id="prediction-title" className="mt-1 text-[2.5rem] leading-11">
            <span className="sr-only">Predicted as </span>
            <span
              className={
                prediction.className === "Real"
                  ? "text-success"
                  : "text-destructive"
              }
            >
              {prediction.className}
            </span>
          </h2>
        </div>
        <p>
          <span className="block text-xs text-muted-foreground">
            Model confidence
          </span>
          <strong className="mt-1 block font-mono text-3xl leading-11 font-normal tracking-tight tabular-nums">
            {percent.format(prediction.confidence)}
          </strong>
        </p>
      </div>
      {result.simulated && (
        <p className="mt-1.5 text-xs text-warning">Simulated · no model ran</p>
      )}

      <p
        id="probabilities-title"
        className="mt-4 border-t pt-4 text-sm font-medium"
      >
        Class probabilities
      </p>
      <dl aria-labelledby="probabilities-title" className="mt-3 space-y-2.5">
        {(["Real", "Fake"] as const).map((label) => {
          const score = prediction.probabilities[label];
          return (
            <div key={label}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                <dt className="flex flex-wrap items-baseline gap-x-2">
                  {label}
                  {label === prediction.className && (
                    <span className="text-xs text-muted-foreground">
                      Predicted
                    </span>
                  )}
                </dt>
                <dd className="font-mono text-sm tabular-nums">
                  {percent.format(score)}
                </dd>
              </div>
              <div
                aria-hidden="true"
                className="h-1.5 overflow-hidden rounded-full bg-secondary"
              >
                <m.div
                  className={
                    label === "Real"
                      ? "size-full origin-left bg-success"
                      : "size-full origin-left bg-destructive"
                  }
                  initial={reducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: score }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.38,
                    ease: "easeOut",
                  }}
                />
              </div>
            </div>
          );
        })}
      </dl>
      <p className="mt-4 text-sm text-muted-foreground">
        Model scores don’t establish whether an image is authentic or
        manipulated.
      </p>
      <TechnicalDetails result={result} />
    </m.section>
  );
}
