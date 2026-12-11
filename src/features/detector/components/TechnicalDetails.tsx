import { ChevronDown } from "lucide-react";
import type { AnalysisResult } from "../analysis-contract";

const milliseconds = (value: number) =>
  `${value.toLocaleString("en", { maximumFractionDigits: 1 })} ms`;

export function TechnicalDetails({ result }: { result: AnalysisResult }) {
  const { model, source, face, timingMs } = result;
  const rows = [
    ["Architecture", model.architecture],
    ["Face detector", model.faceDetector],
    ["Source", `${source.width} × ${source.height} px`],
    [
      "Model input",
      `${model.input.width} × ${model.input.height} × ${model.input.channels}`,
    ],
  ];
  if (face.confidence !== undefined)
    rows.push([
      "Face detection confidence",
      `${(face.confidence * 100).toFixed(1)}%`,
    ]);
  if (model.threshold !== undefined)
    rows.push(["Decision threshold", String(model.threshold)]);
  if (timingMs?.preprocessing !== undefined)
    rows.push(["Preprocessing", milliseconds(timingMs.preprocessing)]);
  if (timingMs?.inference !== undefined)
    rows.push(["Inference", milliseconds(timingMs.inference)]);
  if (timingMs?.total !== undefined)
    rows.push(["Backend total", milliseconds(timingMs.total)]);

  return (
    <details className="group mt-4 border-y">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium hover:text-primary [&::-webkit-details-marker]:hidden">
        Technical details
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-(--motion-fast) ease-(--motion-ease) group-open:rotate-180"
        />
      </summary>
      <dl className="space-y-2 pb-3 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono text-xs leading-6 tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {result.simulated && (
        <p className="pb-3 text-xs text-muted-foreground">
          Model settings are shown for reference. No model or face detector ran.
        </p>
      )}
    </details>
  );
}
