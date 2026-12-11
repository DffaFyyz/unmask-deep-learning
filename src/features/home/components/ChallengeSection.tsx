import { lazy, Suspense } from "react";
import { publicChallengePairs } from "../challenge-data";
import { ChallengeGame } from "./ChallengeGame";

const ChallengeFixture =
  import.meta.env.DEV && import.meta.env.VITE_HOME_CHALLENGE_FIXTURES === "true"
    ? lazy(() => import("../dev/ChallengeFixture"))
    : null;

export function ChallengeSection() {
  return (
    <section
      aria-labelledby="challenge-title"
      className="grid gap-7 border-t py-12 sm:py-16 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:gap-16"
    >
      <div>
        <p className="mb-3 font-mono text-xs text-primary">Real vs Fake</p>
        <h2 id="challenge-title" className="max-w-[14ch]">
          Can you tell the difference?
        </h2>
        <p className="mt-4 max-w-[43ch] text-muted-foreground">
          A convincing portrait can be fabricated from scratch or edited to
          change who appears in it. That matters when images shape what we
          believe about a person or an event.
        </p>
      </div>
      {publicChallengePairs.length ? (
        <ChallengeGame pairs={publicChallengePairs} />
      ) : ChallengeFixture ? (
        <Suspense fallback={<p role="status">Loading development fixtures…</p>}>
          <ChallengeFixture />
        </Suspense>
      ) : (
        <div className="self-center border-l border-primary/60 pl-4 sm:pl-6">
          <h3>Appearance alone is unreliable.</h3>
          <p className="mt-2 max-w-[51ch] text-sm text-muted-foreground sm:text-base">
            Smooth skin, odd shadows, or a soft edge can come from lighting,
            compression, or ordinary editing. None of those clues can establish
            where an image came from.
          </p>
          <p className="mt-4 font-mono text-xs text-muted-foreground">
            The portrait challenge is pending verified images cleared for public
            use.
          </p>
        </div>
      )}
    </section>
  );
}
