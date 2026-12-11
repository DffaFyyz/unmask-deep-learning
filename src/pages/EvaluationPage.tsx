import { lazy, Suspense } from "react";

const EvaluationReport = lazy(() =>
  import("@/features/evaluation/components/EvaluationReport").then(
    ({ EvaluationReport }) => ({ default: EvaluationReport }),
  ),
);

export function EvaluationPage() {
  return (
    <Suspense fallback={<h1 id="page-title">Beyond the numbers.</h1>}>
      <EvaluationReport />
    </Suspense>
  );
}
