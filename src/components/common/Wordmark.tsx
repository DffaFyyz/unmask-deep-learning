import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      translate="no"
      className={cn(
        "inline-block font-display text-3xl leading-none font-bold tracking-[-0.075em] text-foreground",
        className,
      )}
    >
      unmask
      <span aria-hidden="true" className="text-primary">
        .
      </span>
    </span>
  );
}
