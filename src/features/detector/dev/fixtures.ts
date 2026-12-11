import type {
  AnalysisErrorCode,
  AnalysisResult,
  DetectorSample,
} from "@/features/detector/analysis-contract";
import windowImage from "./assets/window.svg";
import windowCrop from "./assets/window-crop.webp";
import studioImage from "./assets/studio.svg";
import studioCrop from "./assets/studio-crop.webp";
import roomImage from "./assets/empty-room.svg";
import pairImage from "./assets/pair.svg";

type Fixture = DetectorSample &
  (
    | { result: Pick<AnalysisResult, "face" | "crop" | "prediction"> }
    | { error: AnalysisErrorCode }
  );

const windowScene = {
  url: windowImage,
  dimensions: { width: 720, height: 480 },
};

export const fixtures: readonly Fixture[] = [
  {
    id: "window",
    label: "Window portrait",
    ...windowScene,
    result: {
      face: { box: { x: 365, y: 65, width: 200, height: 272 } },
      crop: {
        region: { x: 308, y: 46, width: 308, height: 308 },
        imageUrl: windowCrop,
      },
      prediction: {
        className: "Real",
        confidence: 0.91,
        probabilities: { Real: 0.91, Fake: 0.09 },
      },
    },
  },
  {
    id: "studio",
    label: "Studio portrait",
    url: studioImage,
    dimensions: { width: 480, height: 640 },
    result: {
      face: { box: { x: 81, y: 151, width: 202, height: 283 } },
      crop: {
        region: { x: 20, y: 123, width: 330, height: 330 },
        imageUrl: studioCrop,
      },
      prediction: {
        className: "Fake",
        confidence: 0.84,
        probabilities: { Real: 0.16, Fake: 0.84 },
      },
    },
  },
  {
    id: "room",
    label: "No face",
    url: roomImage,
    dimensions: { width: 600, height: 400 },
    error: "no_face",
  },
  {
    id: "pair",
    label: "Multiple faces",
    url: pairImage,
    dimensions: { width: 600, height: 400 },
    error: "multiple_faces",
  },
  { id: "failure", label: "Request failure", ...windowScene, error: "failed" },
  { id: "timeout", label: "Request timeout", ...windowScene, error: "timeout" },
];
