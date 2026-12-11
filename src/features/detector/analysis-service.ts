import {
  AnalysisError,
  type AnalysisInput,
  type AnalysisService,
} from "./analysis-contract";

export const detectorMockEnabled =
  import.meta.env.DEV && import.meta.env.VITE_DETECTOR_MOCK === "true";

export function canAnalyzeImage(input: AnalysisInput) {
  return detectorMockEnabled && input.kind === "sample";
}

export const analyzeImage: AnalysisService = async (input, signal) => {
  signal.throwIfAborted();
  if (import.meta.env.DEV && import.meta.env.VITE_DETECTOR_MOCK === "true") {
    const { analyzeFixture } =
      await import("@/features/detector/dev/mock-analysis");
    return analyzeFixture(input, signal);
  }
  throw new AnalysisError("unavailable");
};
