import { useRef } from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  preparedDataset,
  rawImageCount,
} from "@/features/research/dataset-data";
import { researchStudy } from "@/features/research/research-data";
import { ChapterNavigation } from "./ChapterNavigation";
import {
  DatasetChapter,
  IntegrityChapter,
  OverviewChapter,
  SplittingChapter,
} from "./DataChapters";
import {
  ArchitecturesChapter,
  ExperimentsChapter,
  PreprocessingChapter,
  TrainingChapter,
} from "./ModelChapters";
import { formatCount } from "../format-count";
import "../journal.css";

export function MethodologyJournal() {
  const article = useRef<HTMLElement>(null);
  return (
    <div>
      <header className="grid items-end gap-7 pb-9 sm:pb-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-12">
        <div>
          <p className="mb-3 font-mono text-sm text-primary">
            Unmask research journal
          </p>
          <h1 id="page-title">Behind the prediction.</h1>
          <p className="mt-4 max-w-[43ch] text-lg text-muted-foreground">
            Explore the data, engineering, and scientific decisions behind
            Unmask.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <a href="#research-overview">
              Start reading <ArrowDown aria-hidden />
            </a>
          </Button>
        </div>
        <dl className="grid grid-cols-3 gap-2 lg:pb-1">
          {[
            { label: "Raw files", value: rawImageCount },
            { label: "Retained crops", value: preparedDataset.retained },
            { label: "Training runs", value: researchStudy.experiments },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-display text-[clamp(1.25rem,3.5vw,2rem)] font-semibold tabular-nums">
                {formatCount(value)}
              </dd>
            </div>
          ))}
        </dl>
      </header>
      <div className="journal-layout grid items-start">
        <ChapterNavigation article={article} />
        <article
          ref={article}
          aria-label="Unmask methodology"
          className="min-w-0 max-w-[53rem]"
        >
          <OverviewChapter />
          <DatasetChapter />
          <IntegrityChapter />
          <SplittingChapter />
          <PreprocessingChapter />
          <ArchitecturesChapter />
          <TrainingChapter />
          <ExperimentsChapter />
        </article>
      </div>
    </div>
  );
}
