import { ArrowDown, ArrowRight, ScanLine } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { ChallengeSection } from "./ChallengeSection";
import { PipelineSection } from "./PipelineSection";
import { PortraitDemo } from "./PortraitDemo";
import { ResearchSection } from "./ResearchSection";

export function HomeContent() {
  return (
    <div>
      <section
        aria-labelledby="page-title"
        className="grid items-center gap-8 pb-12 sm:pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 xl:gap-20"
      >
        <div>
          <p className="mb-4 font-mono text-xs text-primary sm:text-sm">
            Facial image forensics
          </p>
          <h1
            id="page-title"
            className="text-[clamp(2.75rem,6vw,4.5rem)] leading-[1.03]"
          >
            <span className="block">See beyond</span>
            <span className="block">the surface.</span>
          </h1>
          <p className="mt-5 max-w-[39ch] text-base text-muted-foreground sm:text-lg">
            Unmask is a research project that uses deep learning to detect
            synthetic or manipulated faces in still images. See how a portrait
            is prepared and what the model can tell you about it.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button asChild>
              <Link to={routes.detector.path}>
                Analyze an image <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <a href="#research">
                Explore the research <ArrowDown aria-hidden />
              </a>
            </Button>
          </div>
        </div>
        <div className="w-full max-w-lg lg:justify-self-end">
          <PortraitDemo />
        </div>
      </section>

      <ChallengeSection />
      <PipelineSection />
      <ResearchSection />

      <section
        aria-labelledby="closing-title"
        className="flex flex-wrap items-center justify-between gap-6 border-t py-9 sm:py-12"
      >
        <div>
          <h2 id="closing-title">Look a little closer.</h2>
          <p className="mt-2 text-muted-foreground">
            Start with a clear photo of one face. The current Detector supports
            image previews.
          </p>
        </div>
        <Button asChild>
          <Link to={routes.detector.path}>
            <ScanLine aria-hidden /> Analyze an image
          </Link>
        </Button>
      </section>
    </div>
  );
}
