import { lazy, Suspense } from "react";

const DetectorWorkbench = lazy(() =>
  import("@/features/detector/components/DetectorWorkbench").then(
    ({ DetectorWorkbench }) => ({ default: DetectorWorkbench }),
  ),
);

const heading = (
  <header>
    <h1 id="page-title" className="text-[2rem] leading-tight sm:text-[2.5rem]">
      Deepfake Detector
    </h1>
    <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
      Inspect a single face, from the original image to the model’s prediction.
    </p>
  </header>
);

export function DetectorPage() {
  return (
    <Suspense
      fallback={
        <div className="my-auto space-y-6 py-6 text-center">
          {heading}
          <p role="status">Loading detector…</p>
        </div>
      }
    >
      <DetectorWorkbench heading={heading} />
    </Suspense>
  );
}
