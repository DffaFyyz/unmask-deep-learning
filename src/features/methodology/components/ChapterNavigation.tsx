import { BookOpen, ChevronDown } from "lucide-react";
import { useRef, type RefObject } from "react";
import { chapterNumber, chapters as methodologyChapters } from "../chapters";
import { useChapterNavigation } from "../use-chapter-navigation";

export function ChapterNavigation({
  article,
  chapters = methodologyChapters,
  label = "Methodology chapters",
}: {
  article: RefObject<HTMLElement | null>;
  chapters?: readonly { id: string; label: string }[];
  label?: string;
}) {
  const mobileBar = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const { chapter, progress } = useChapterNavigation(
    article,
    mobileBar,
    chapters,
  );

  function links(closeMenu = false) {
    return (
      <ol className="space-y-0.5">
        {chapters.map(({ id, label }, index) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={chapter === index ? "location" : undefined}
              onClick={(event) => {
                if (
                  !closeMenu ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.altKey ||
                  event.shiftKey
                )
                  return;
                if (menu.current) menu.current.open = false;
                document.getElementById(id)?.focus({ preventScroll: true });
              }}
              className="flex min-h-11 items-center gap-2.5 border-l-2 border-transparent py-2 pl-3 text-sm text-muted-foreground hover:text-foreground aria-[current=location]:border-primary aria-[current=location]:text-primary"
            >
              <span className="font-mono text-xs">{chapterNumber(index)}</span>
              {label}
            </a>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className="journal-nav sticky top-0 z-20 self-start bg-background">
      <nav aria-label={label} className="journal-desktop-nav hidden pt-3">
        <p className="mb-2 flex items-center gap-2 text-sm font-medium">
          <BookOpen aria-hidden className="size-4 text-primary" /> On this page
        </p>
        {links()}
        <div className="mt-4 flex items-center gap-2">
          <progress
            aria-label="Reading progress"
            max={100}
            value={progress}
            className="journal-progress min-w-0 flex-1"
          />
          <span
            aria-hidden
            className="w-10 text-right font-mono text-xs text-muted-foreground"
          >
            {progress}%
          </span>
        </div>
      </nav>
      <nav
        ref={mobileBar}
        aria-label={label}
        className="journal-mobile-nav relative bg-surface"
      >
        <details
          ref={menu}
          className="group"
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !menu.current?.open) return;
            menu.current.open = false;
            summary.current?.focus();
          }}
        >
          <summary
            ref={summary}
            className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-2 py-2 text-sm [&::-webkit-details-marker]:hidden"
          >
            <span>
              <span className="mr-2 font-mono text-xs text-primary">
                {chapterNumber(chapter)} /{" "}
                {String(chapters.length).padStart(2, "0")}
              </span>
              {chapters[chapter].label}
            </span>
            <ChevronDown
              aria-hidden
              className="size-4 shrink-0 group-open:rotate-180"
            />
          </summary>
          <div className="absolute inset-x-0 top-full z-10 max-h-[calc(100dvh-4rem)] overflow-y-auto border bg-background p-2 shadow-lg">
            {links(true)}
          </div>
        </details>
        <progress
          aria-label="Reading progress"
          max={100}
          value={progress}
          className="journal-progress block w-full"
        />
      </nav>
    </div>
  );
}
