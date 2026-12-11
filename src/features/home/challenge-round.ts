import type { ChallengePair } from "./challenge-data";

export type PortraitPosition = 0 | 1;

type ChallengeRound = {
  pair: ChallengePair;
  fakeAt: PortraitPosition;
  selected: PortraitPosition | null;
};

export function nextChallengeRound(
  pairs: readonly ChallengePair[],
  previousId?: string,
  random = Math.random,
): ChallengeRound | null {
  const alternatives = pairs.filter(({ id }) => id !== previousId);
  const choices = alternatives.length ? alternatives : pairs;
  if (!choices.length) return null;

  return {
    pair: choices[Math.floor(random() * choices.length)],
    fakeAt: random() < 0.5 ? 0 : 1,
    selected: null,
  };
}

export function answerChallenge(
  round: ChallengeRound,
  selected: PortraitPosition,
) {
  return round.selected === null ? { ...round, selected } : round;
}

export function evaluateChallenge(round: ChallengeRound) {
  return round.selected === null ? null : round.selected === round.fakeAt;
}

export function resetChallenge(round: ChallengeRound): ChallengeRound {
  return { ...round, selected: null };
}
