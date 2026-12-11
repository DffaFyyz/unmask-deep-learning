import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { researchStudy } from "@/features/research/research-data";

export function ResearchSection() {
  const {
    architectures,
    dataset,
    experiments,
    backboneLearningRates,
    deployment,
  } = researchStudy;
  const { test, threshold } = deployment;

  return (
    <section
      id="research"
      tabIndex={-1}
      aria-labelledby="research-title"
      className="grid scroll-mt-6 gap-8 border-t py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16"
    >
      <div>
        <p className="mb-3 font-mono text-xs text-primary">
          Behind the research
        </p>
        <h2 id="research-title" className="max-w-[16ch]">
          Built through experimentation.
        </h2>
        <p className="mt-4 max-w-[51ch] text-muted-foreground">
          On {dataset}, we ran {experiments} experiments across three
          architectures. We trained new classification heads, then fine-tuned
          selected layers of the pretrained backbones at learning rates of{" "}
          <span className="font-mono text-sm text-foreground">
            {backboneLearningRates.join(" and ")}
          </span>
          .
        </p>
        <ul
          aria-label="Architectures evaluated"
          className="mt-5 max-w-md divide-y border-y"
        >
          {architectures.map(({ name, family }) => (
            <li
              key={name}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm"
            >
              <span className="font-medium">{name}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {family}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="self-start rounded-lg border bg-surface p-5 sm:p-7">
        <p className="font-mono text-xs text-primary">
          Selected on validation · {deployment.experiment}
        </p>
        <h3 className="mt-2 text-[1.625rem]">{deployment.architecture.name}</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Held-out {dataset} test set · {test.samples.toLocaleString("en-US")}{" "}
          face crops
        </p>
        <dl className="mt-5">
          <div className="flex flex-col">
            <dt className="text-sm text-muted-foreground">Test accuracy</dt>
            <dd className="mt-0.5 font-display text-[clamp(2.75rem,7vw,4.75rem)] leading-none font-semibold tracking-tight tabular-nums">
              {(test.accuracy * 100).toFixed(2)}%
            </dd>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-4 border-t pt-4">
            <div>
              <dt className="text-sm text-muted-foreground">Fake F1</dt>
              <dd className="mt-1 font-mono text-lg tabular-nums">
                {test.fakeF1.toFixed(4)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">ROC-AUC</dt>
              <dd className="mt-1 font-mono text-lg tabular-nums">
                {test.rocAuc.toFixed(4)}
              </dd>
            </div>
          </div>
        </dl>
        <p className="mt-4 max-w-[50ch] text-sm text-muted-foreground">
          Accuracy and F1 use the fixed {threshold} threshold. These results
          describe this test set. Performance on other image sources may differ.
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link to={routes.evaluation.path}>
            View the evaluation <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  );
}
