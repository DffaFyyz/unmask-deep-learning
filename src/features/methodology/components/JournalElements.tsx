import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  researchSources,
  type ResearchSourceId,
} from "@/features/research/research-sources";
import { chapterNumber, chapters } from "../chapters";

export function Chapter({
  index,
  lead,
  children,
  sources,
}: {
  index: number;
  lead: string;
  children: ReactNode;
  sources: readonly ResearchSourceId[];
}) {
  const { id, label, heading } = chapters[index];
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className="journal-chapter"
    >
      <header className="journal-chapter-header">
        <p className="mb-3 flex items-baseline gap-3 text-sm font-medium text-muted-foreground">
          <span className="font-mono text-xs text-primary">
            {chapterNumber(index)}
          </span>
          {label}
        </p>
        <h2 id={`${id}-title`}>{heading}</h2>
        <p className="mt-3 max-w-[58ch] text-muted-foreground sm:mt-4 sm:text-lg">
          {lead}
        </p>
      </header>
      <div className="journal-chapter-body">{children}</div>
      <TechnicalNote title="Research sources" variant="sources">
        <ul className="space-y-3">
          {sources.map((key) => {
            const source = researchSources[key];
            return (
              <li key={key}>
                {"href" in source ? (
                  <a
                    href={source.href}
                    className="text-primary underline underline-offset-4"
                  >
                    {source.title}
                  </a>
                ) : (
                  <strong className="font-medium text-foreground">
                    {source.title}
                  </strong>
                )}
                <p className="mt-0.5 text-pretty break-words">
                  {source.artifact}
                </p>
              </li>
            );
          })}
        </ul>
      </TechnicalNote>
    </section>
  );
}

export function TechnicalNote({
  title,
  children,
  variant = "technical",
}: {
  title: string;
  children: ReactNode;
  variant?: "technical" | "sources";
}) {
  return (
    <details
      className={
        variant === "sources" ? "journal-note journal-sources" : "journal-note"
      }
    >
      <summary className="journal-note-trigger text-sm font-medium">
        <span>{title}</span>
        <ChevronDown aria-hidden className="size-4" />
      </summary>
      <div className="journal-note-content space-y-3 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </details>
  );
}

export function Figure({
  id,
  number,
  title,
  kind,
  children,
  caption,
}: {
  id: string;
  number: string;
  title: string;
  kind: string;
  children: ReactNode;
  caption: ReactNode;
}) {
  return (
    <figure
      aria-labelledby={`${id}-title`}
      className="journal-figure min-w-0 rounded-lg border bg-surface px-3.5 py-4 sm:px-6 sm:py-5"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 sm:mb-5">
        <h3
          id={`${id}-title`}
          className="flex flex-wrap items-baseline gap-x-2.5 text-xl sm:text-[1.375rem]"
        >
          <span className="font-mono text-xs font-normal tracking-normal text-primary">
            Fig. {number}
          </span>
          {title}
        </h3>
        <span className="font-mono text-xs text-muted-foreground">{kind}</span>
      </div>
      {children}
      <figcaption className="mt-4 max-w-[70ch] text-sm leading-relaxed text-pretty text-muted-foreground sm:mt-5">
        {caption}
      </figcaption>
    </figure>
  );
}

export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="mb-4 flex flex-wrap gap-2">
      {options.map((option) => (
        <Choice
          key={option.id}
          selected={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </Choice>
      ))}
    </div>
  );
}

export function Choice({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={selected ? "default" : "outline"}
      aria-pressed={selected}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
