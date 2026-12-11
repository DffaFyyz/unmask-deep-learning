import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { researchStudy } from "@/features/research/research-data";
import { portraitDemo, portraitRect } from "../portrait-demo";

const stages = [
  {
    title: "Locate",
    detail:
      "YuNet finds the face and marks its position in the original image.",
    visual: (
      <div className="relative size-24 overflow-hidden rounded-sm border">
        <img
          src={portraitDemo.sourceImage}
          alt=""
          loading="lazy"
          width={96}
          height={96}
        />
        <span
          className="absolute border border-primary"
          style={portraitRect(portraitDemo.face)}
        />
      </div>
    ),
  },
  {
    title: "Prepare",
    detail:
      "Crop around the face, resize to 224 × 224 RGB, and normalize the pixels with ImageNet statistics.",
    visual: (
      <div className="relative size-24">
        <img
          src={portraitDemo.cropImage}
          alt=""
          loading="lazy"
          width={96}
          height={96}
          className="rounded-sm border"
        />
        <span className="absolute right-0 bottom-0 left-0 bg-background/90 py-0.5 text-center font-mono text-[0.625rem] text-primary">
          224 × 224
        </span>
      </div>
    ),
  },
  {
    title: "Analyze",
    detail: `${researchStudy.deployment.architecture.name} processes the prepared face and returns a score for each class.`,
    visual: (
      <svg viewBox="0 0 112 96" className="h-24 w-full max-w-28" fill="none">
        <path
          d="M8 48h17m18 0h12m18 0h14m0 0v-24m0 24v24m0-48h17m-17 48h17"
          stroke="currentColor"
          className="text-muted-foreground"
        />
        <path
          d="M25 26h18v44H25zm30 7h18v30H55z"
          className="fill-surface stroke-primary"
        />
        <circle cx="104" cy="24" r="3" className="fill-primary" />
        <circle cx="104" cy="72" r="3" className="fill-primary" />
      </svg>
    ),
  },
  {
    title: "Interpret",
    detail:
      "Inspect the predicted class, both probabilities, and a Grad-CAM view when available.",
    visual: (
      <div className="flex h-24 w-full max-w-28 flex-col justify-center gap-2.5 font-mono text-xs">
        <span className="border-b border-success/50 pb-1 text-success">
          Real
        </span>
        <span className="border-b border-destructive/50 pb-1 text-destructive">
          Fake
        </span>
      </div>
    ),
  },
];

export function PipelineSection() {
  return (
    <section
      aria-labelledby="pipeline-title"
      className="border-t py-12 sm:py-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-3 font-mono text-xs text-primary">How it works</p>
          <h2 id="pipeline-title">From pixels to prediction.</h2>
        </div>
        <Button asChild variant="outline">
          <Link to={routes.methodology.path}>
            Read the methodology <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>

      <ol className="mt-8 grid border-t sm:grid-cols-2 lg:grid-cols-4">
        {stages.map(({ title, detail, visual }, index) => (
          <li
            key={title}
            className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-4 border-b py-5 sm:block sm:px-5 sm:odd:border-r sm:odd:pl-0 lg:border-r lg:odd:not-first:pl-5 lg:last:border-r-0"
          >
            <div aria-hidden="true">{visual}</div>
            <div className="min-w-0 sm:mt-4">
              <h3 className="flex flex-wrap items-baseline gap-x-2 text-[1.375rem]">
                <span
                  aria-hidden="true"
                  className="font-mono text-xs font-normal tracking-normal text-primary"
                >
                  0{index + 1}
                </span>
                {title}
              </h3>
              <p className="mt-2 max-w-[30ch] text-sm text-muted-foreground">
                {detail}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">
        A prediction is one signal to examine. It cannot establish whether an
        image is authentic.
      </p>
    </section>
  );
}
