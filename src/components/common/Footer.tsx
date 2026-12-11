import { Wordmark } from "@/components/common/Wordmark";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="shell-container flex flex-col gap-6 py-7 sm:flex-row sm:items-end sm:justify-between sm:py-8">
        <div className="space-y-2">
          <Wordmark className="text-4xl" />
          <p className="text-sm text-muted-foreground">
            See beyond the surface.
          </p>
        </div>
        <div className="space-y-1 text-sm sm:text-right">
          <p className="font-medium">Facial image forensics</p>
          <p className="font-mono text-xs text-muted-foreground">
            Still images only
          </p>
        </div>
      </div>
    </footer>
  );
}
