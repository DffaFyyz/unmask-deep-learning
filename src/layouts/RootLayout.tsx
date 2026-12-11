import { useEffect, useRef } from "react";
import { Link, matchPath, Outlet, useLocation } from "react-router-dom";
import { Footer } from "@/components/common/Footer";
import { Navigation } from "@/components/common/Navigation";
import { Wordmark } from "@/components/common/Wordmark";
import { routes } from "@/config/routes";

export function RootLayout() {
  const { pathname } = useLocation();
  const isDetector = matchPath(routes.detector.path, pathname) !== null;
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    const routeLabel = Object.values(routes).find(({ path }) =>
      matchPath(path, pathname),
    )?.label;
    document.title =
      routeLabel === routes.home.label
        ? "Unmask | Facial image forensics"
        : `${routeLabel ?? "Page not found"} | Unmask`;

    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      mainRef.current?.focus();
    }
  }, [pathname]);

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main-content"
        className="sr-only z-10 rounded-sm bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:absolute focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-surface pt-[env(safe-area-inset-top)]">
        <div className="shell-container flex flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <Link
            to={routes.home.path}
            aria-label="Unmask home"
            className="inline-flex min-h-14 items-center self-start hover:underline hover:underline-offset-4 sm:self-center"
          >
            <Wordmark />
          </Link>
          <Navigation />
        </div>
      </header>
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        aria-labelledby="page-title"
        className={`shell-container flex-1 focus-visible:outline-offset-[-4px] ${
          isDetector
            ? "flex flex-col"
            : pathname === routes.home.path
              ? "py-[clamp(2rem,5vw,4.5rem)]"
              : "space-y-6 py-[clamp(3rem,8vw,7rem)]"
        }`}
      >
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
