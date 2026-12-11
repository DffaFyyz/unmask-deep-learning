import assert from "node:assert/strict";
import test from "node:test";
import { publicChallengePairs } from "../src/features/home/challenge-data.ts";
import {
  answerChallenge,
  evaluateChallenge,
  nextChallengeRound,
  resetChallenge,
} from "../src/features/home/challenge-round.ts";

const portrait = { src: "test-only", alt: "Test portrait" };
const pairs = ["first", "second", "third"].map((id) => ({
  id,
  fake: portrait,
  real: portrait,
}));

test("evaluates the selected position against the randomized answer once", () => {
  const round = nextChallengeRound(pairs, undefined, () => 0.2);
  assert.equal(evaluateChallenge(round), null);
  assert.equal(evaluateChallenge(answerChallenge(round, 0)), true);
  const wrong = answerChallenge(round, 1);
  assert.equal(evaluateChallenge(wrong), false);
  assert.equal(answerChallenge(wrong, 0), wrong);
});

test("randomizes the pair and allows either image position to be the fake", () => {
  const draws = [0.8, 0.8];
  const last = nextChallengeRound(pairs, undefined, () => draws.shift());
  const first = nextChallengeRound(pairs, undefined, () => 0.1);
  assert.equal(last.pair.id, "third");
  assert.equal(last.fakeAt, 1);
  assert.equal(first.pair.id, "first");
  assert.equal(first.fakeAt, 0);
});

test("advances to a different pair and starts the new round unanswered", () => {
  const current = answerChallenge(
    nextChallengeRound(pairs, undefined, () => 0),
    0,
  );
  const next = nextChallengeRound(pairs, current.pair.id, () => 0);
  assert.equal(next.pair.id, "second");
  assert.equal(evaluateChallenge(next), null);
  assert.equal(
    nextChallengeRound([pairs[0]], "first", () => 0).pair.id,
    "first",
  );
});

test("reset clears the answer and preserves the pair and presentation order", () => {
  const round = nextChallengeRound(pairs, undefined, () => 0.9);
  const reset = resetChallenge(answerChallenge(round, 0));
  assert.deepEqual(reset, round);
  assert.equal(evaluateChallenge(reset), null);
});

test("empty challenge data has no round, and any public pairs have provenance", () => {
  assert.equal(nextChallengeRound([]), null);
  for (const { real, fake } of publicChallengePairs) {
    for (const portrait of [real, fake]) {
      assert.ok(portrait.src && portrait.alt);
      assert.ok(
        portrait.provenance.sourceName && portrait.provenance.usageRights,
      );
      assert.equal(new URL(portrait.provenance.sourceUrl).protocol, "https:");
    }
  }
});
