export type ChallengePortrait = {
  src: string;
  alt: string;
  provenance?: {
    sourceName: string;
    sourceUrl: string;
    usageRights: string;
  };
};

export type ChallengePair = {
  id: string;
  real: ChallengePortrait;
  fake: ChallengePortrait;
};

type VerifiedPortrait = ChallengePortrait & {
  provenance: NonNullable<ChallengePortrait["provenance"]>;
};

type VerifiedChallengePair = ChallengePair & {
  real: VerifiedPortrait;
  fake: VerifiedPortrait;
};

// Add only portraits whose source establishes the label and public usage rights.
export const publicChallengePairs: readonly VerifiedChallengePair[] = [];
