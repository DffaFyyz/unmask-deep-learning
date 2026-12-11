import { useEffect, useRef, useState } from "react";

export function usePortraitPlayback() {
  const stage = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const target = stage.current;
    if (!target) return;

    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
    });
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncVisibility();
    observer.observe(target);
    document.addEventListener("visibilitychange", syncVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  return {
    stage,
    playing: inView && pageVisible && !paused,
    paused,
    togglePaused: () => setPaused((value) => !value),
  };
}
