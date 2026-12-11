export type Dimensions = { width: number; height: number };

/** Pixel edges in the upright, EXIF-oriented source image; origin at top left. */
export type SourceRect = Dimensions & { x: number; y: number };

export type PredictionClass = "Real" | "Fake";

export type AnalysisResult = {
  simulated: boolean;
  prediction: {
    className: PredictionClass;
    confidence: number;
    probabilities: Record<PredictionClass, number>;
  };
  source: Dimensions;
  face: { box: SourceRect; confidence?: number };
  crop: {
    /** In-source extraction region, excluding any out-of-frame padding. */
    region: SourceRect;
    imageUrl: string;
  };
  gradCam?: { imageUrl: string };
  model: {
    architecture: string;
    faceDetector: string;
    input: Dimensions & { channels: number };
    threshold?: number;
  };
  timingMs?: { preprocessing?: number; inference?: number; total?: number };
};

export type AnalysisErrorCode =
  "no_face" | "multiple_faces" | "timeout" | "unavailable" | "failed";

export class AnalysisError extends Error {
  constructor(readonly code: AnalysisErrorCode) {
    super(code);
    this.name = "AnalysisError";
  }
}

export type AnalysisInput =
  { kind: "upload"; file: File } | { kind: "sample"; id: string };

export type DetectorSample = {
  id: string;
  label: string;
  url: string;
  dimensions: Dimensions;
};

export type AnalysisService = (
  input: AnalysisInput,
  signal: AbortSignal,
) => Promise<AnalysisResult>;
