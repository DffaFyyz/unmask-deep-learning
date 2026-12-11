import studio from "@/features/detector/dev/assets/studio.svg";
import windowPortrait from "@/features/detector/dev/assets/window.svg";
import type { ChallengePair } from "../challenge-data";
import { ChallengeGame } from "../components/ChallengeGame";

const fixtures: readonly ChallengePair[] = [
  {
    id: "home-scripted-pair",
    real: { src: windowPortrait, alt: "Illustrated face by a window" },
    fake: { src: studio, alt: "Illustrated face in a studio" },
  },
];

export default function ChallengeFixture() {
  return (
    <div>
      <p className="mb-1 text-sm text-warning">
        Development preview. Both labels are scripted for these illustrations.
      </p>
      <ChallengeGame
        pairs={fixtures}
        instructions="Pick the illustration with the scripted Fake label."
      />
    </div>
  );
}
