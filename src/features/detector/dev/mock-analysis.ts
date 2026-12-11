import {
  AnalysisError,
  type AnalysisService,
} from "@/features/detector/analysis-contract";
import { fixtures } from "./fixtures";

export const analyzeFixture: AnalysisService = async (input, signal) => {
  signal.throwIfAborted();
  const fixture =
    input.kind === "sample"
      ? fixtures.find(({ id }) => id === input.id)
      : undefined;

  if (!fixture) throw new AnalysisError("unavailable");

  // Simulate transport only. This delay is never included in result metadata.
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, 550);
    signal.addEventListener("abort", abort, { once: true });
  });
  signal.throwIfAborted();

  if ("error" in fixture) throw new AnalysisError(fixture.error);
  return {
    simulated: true,
    source: fixture.dimensions,
    ...fixture.result,
    model: {
      architecture: "EfficientNet-B0",
      faceDetector: "YuNet",
      input: { width: 224, height: 224, channels: 3 },
      threshold: 0.5,
    },
  };
};
