import { ArrowRight, ChevronDown } from "lucide-react";
import type { DetectorSample } from "../analysis-contract";
import { fixtures } from "../dev/fixtures";

export function SamplePicker({
  selected,
  onSelect,
}: {
  selected?: string;
  onSelect: (sample: DetectorSample) => void;
}) {
  return (
    <section aria-labelledby="samples-title" className="mt-6">
      <div className="grid items-center gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <h2 id="samples-title" className="text-lg tracking-tight">
            Try a demo image
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Illustrated samples with simulated results.
          </p>
        </div>
        <div>
          <div className="grid gap-2 sm:grid-cols-2">
            {fixtures
              .filter((fixture) => "result" in fixture)
              .map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  aria-pressed={selected === sample.id}
                  onClick={() => onSelect(sample)}
                  className="group flex min-h-15 items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-surface aria-pressed:bg-surface aria-pressed:text-primary"
                >
                  <img
                    src={sample.url}
                    alt=""
                    className="h-12 w-16 shrink-0 rounded-sm bg-surface object-cover"
                  />
                  <span>
                    <span className="block text-sm font-medium">
                      {sample.label}
                    </span>
                    <span className="block font-mono text-xs text-muted-foreground">
                      {sample.dimensions.width} × {sample.dimensions.height}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="ml-auto size-4 shrink-0 text-muted-foreground group-hover:text-primary group-aria-pressed:text-primary"
                  />
                </button>
              ))}
          </div>
        </div>
      </div>
      <details className="group mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          Test error scenarios
          <ChevronDown
            aria-hidden="true"
            className="size-4 group-open:rotate-180"
          />
        </summary>
        <div className="flex flex-wrap gap-2">
          {fixtures
            .filter((fixture) => "error" in fixture)
            .map((sample) => (
              <button
                key={sample.id}
                type="button"
                aria-pressed={selected === sample.id}
                onClick={() => onSelect(sample)}
                className="min-h-11 rounded-md border px-3 text-sm hover:bg-surface aria-pressed:border-primary"
              >
                {sample.label}
              </button>
            ))}
        </div>
      </details>
    </section>
  );
}
