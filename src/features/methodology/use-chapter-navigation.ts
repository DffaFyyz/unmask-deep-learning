import { useEffect, useState, type RefObject } from "react";
import { useLocation } from "react-router-dom";
import { chapters } from "./chapters";

export function useChapterNavigation(
  article: RefObject<HTMLElement | null>,
  mobileBar: RefObject<HTMLElement | null>,
  sections: readonly { id: string }[] = chapters,
) {
  const { hash } = useLocation();
  const [reading, setReading] = useState({ chapter: 0, progress: 0 });

  useEffect(() => {
    const target = sections.find(({ id }) => `#${id}` === hash);
    if (!target) return;
    // Also handle a direct URL before the lazy route has mounted.
    const frame = window.requestAnimationFrame(() => {
      const section = document.getElementById(target.id);
      section?.scrollIntoView();
      section?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hash, sections]);

  useEffect(() => {
    const content = article.current;
    const bar = mobileBar.current;
    if (!content || !bar) return;
    const elements = sections.flatMap(
      ({ id }) => document.getElementById(id) ?? [],
    );
    let frame = 0;
    const measure = () => {
      frame = 0;
      const offset = bar.offsetHeight + 24;
      const line = Math.max(offset, Math.min(160, window.innerHeight * 0.2));
      let chapter = 0;
      for (const [index, section] of elements.entries()) {
        if (section.getBoundingClientRect().top > line) break;
        chapter = index;
      }
      const { top, bottom, height } = content.getBoundingClientRect();
      const progress =
        bottom <= window.innerHeight
          ? 100
          : Math.round(
              100 *
                Math.min(
                  1,
                  Math.max(0, -top / Math.max(1, height - window.innerHeight)),
                ),
            );
      setReading((previous) =>
        previous.chapter === chapter && previous.progress === progress
          ? previous
          : { chapter, progress },
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(content);
    observer.observe(bar);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, [article, mobileBar, sections]);

  return reading;
}
