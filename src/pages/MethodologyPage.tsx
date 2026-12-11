import { lazy, Suspense } from "react";

const MethodologyJournal = lazy(() =>
  import("@/features/methodology/components/MethodologyJournal").then(
    ({ MethodologyJournal }) => ({ default: MethodologyJournal }),
  ),
);

export function MethodologyPage() {
  return (
    <Suspense fallback={<h1 id="page-title">Behind the prediction.</h1>}>
      <MethodologyJournal />
    </Suspense>
  );
}
