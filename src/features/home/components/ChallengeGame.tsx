import { ArrowRight } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import type { ChallengePair } from "../challenge-data";
import {
  answerChallenge,
  evaluateChallenge,
  nextChallengeRound,
  resetChallenge,
} from "../challenge-round";

export function ChallengeGame({
  pairs,
  instructions = "Which image is synthetic or manipulated?",
}: {
  pairs: readonly ChallengePair[];
  instructions?: string;
}) {
  const [round, setRound] = useState(() => nextChallengeRound(pairs));
  const [imageFailed, setImageFailed] = useState(false);
  const firstChoice = useRef<HTMLButtonElement>(null);
  if (!round) return <p>Verified portrait pairs are unavailable.</p>;

  const correct = evaluateChallenge(round);
  const revealed = correct !== null;
  const fakeLetter = round.fakeAt === 0 ? "A" : "B";

  function next() {
    setRound(nextChallengeRound(pairs, round?.pair.id));
    setImageFailed(false);
    firstChoice.current?.focus();
  }

  return (
    <div>
      <p className="mb-3 text-sm">{instructions}</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {([0, 1] as const).map((position) => {
          const fake = round.fakeAt === position;
          const portrait = fake ? round.pair.fake : round.pair.real;
          const letter = position === 0 ? "A" : "B";
          return (
            <div key={position} className="min-w-0">
              <button
                type="button"
                ref={position === 0 ? firstChoice : undefined}
                aria-disabled={revealed || imageFailed}
                aria-pressed={round.selected === position}
                onClick={() => {
                  if (!imageFailed) {
                    setRound(
                      (current) =>
                        current && answerChallenge(current, position),
                    );
                  }
                }}
                className="block w-full overflow-hidden rounded-lg border bg-surface text-left not-aria-disabled:hover:border-primary/65 aria-pressed:border-primary"
              >
                <img
                  key={portrait.src}
                  src={portrait.src}
                  alt={portrait.alt}
                  loading="lazy"
                  width={320}
                  height={320}
                  onError={() => setImageFailed(true)}
                  className="aspect-square w-full border-b object-cover"
                />
                <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 px-2 py-2.5 text-sm sm:px-3">
                  <span>Image {letter}</span>
                  {revealed && (
                    <strong
                      className={fake ? "text-destructive" : "text-success"}
                    >
                      {fake ? "Fake" : "Real"}
                    </strong>
                  )}
                </span>
              </button>
              {revealed && portrait.provenance && (
                <a
                  href={portrait.provenance.sourceUrl}
                  className="mt-2 inline-block text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  {portrait.provenance.sourceName} ·{" "}
                  {portrait.provenance.usageRights}
                </a>
              )}
            </div>
          );
        })}
      </div>
      <div role="status" className="mt-3 space-y-1 text-sm">
        {imageFailed ? (
          <p>One of the portraits could not load.</p>
        ) : revealed ? (
          <>
            <p className="font-medium">
              {correct
                ? "That matches the label."
                : "That does not match the label."}{" "}
              Image {fakeLetter} is labeled Fake.
            </p>
            <p className="text-muted-foreground">
              Lighting, compression, and ordinary retouching can look like
              manipulation. A convincing face can still be synthetic.
            </p>
          </>
        ) : null}
      </div>
      {(revealed || imageFailed) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {pairs.length > 1 && (
            <Button variant="outline" onClick={next}>
              Try another pair
            </Button>
          )}
          {revealed && !imageFailed && (
            <Button
              variant="ghost"
              onClick={() => {
                setRound((current) => current && resetChallenge(current));
                firstChoice.current?.focus();
              }}
            >
              Reset choice
            </Button>
          )}
          <Button asChild variant="ghost">
            <Link to={routes.detector.path}>
              Open Detector <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
