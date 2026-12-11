export const datasetCategories = [
  {
    id: "wiki",
    name: "Wiki",
    label: 0,
    rawImages: 30000,
    origin: "Original photographs from IMDB-WIKI.",
  },
  {
    id: "inpainting",
    name: "Inpainting",
    label: 1,
    rawImages: 30000,
    origin:
      "Stable Diffusion Inpainting replaces content in a masked facial region.",
  },
  {
    id: "insight",
    name: "InsightFace",
    label: 1,
    rawImages: 30000,
    origin: "InsightFace swaps a face into an existing image.",
  },
  {
    id: "text2img",
    name: "Text-to-Image",
    label: 1,
    rawImages: 30000,
    origin: "Stable Diffusion v1.5 generates an image from a text prompt.",
  },
] as const;

export const classNames = { 0: "Real", 1: "Fake" } as const;
export const rawImageCount = datasetCategories.reduce(
  (sum, category) => sum + category.rawImages,
  0,
);
export const datasetUrl = "https://huggingface.co/datasets/OpenRL/DeepFakeFace";
export const rawImageAudit = {
  wikiUniqueDimensions: 9202,
  generatedImageSidePx: 512,
} as const;

// Historical evidence from Notebooks 01 and 02. The recovery notebook is a separate protocol.
export const integrityHistory = {
  initialGroups: 22191,
  singletonGroups: 14382,
  pairedGroups: 7809,
  afterExactGroups: 22012,
  afterHistoricalNearGroups: 22002,
  uniqueOriginalHashes: 119821,
  redundantOriginalRows: 179,
  implicatedOriginalRows: 344,
  crossGroupExactSets: 165,
  uniqueRealImages: 29821,
  perceptualBits: 64,
  candidateDistance: 4,
  historicalCandidates: 11,
  confirmed: 10,
  exploratorySplitCounts: [41746, 8902, 8994],
} as const;

type CategoryId = (typeof datasetCategories)[number]["id"];
type SplitRecord = {
  id: "train" | "val" | "test";
  name: string;
  targetGroupPercent: number;
  attempted: number;
  noFace: number;
  attemptedGroups: number;
  retainedGroups: number;
  retained: Readonly<Record<CategoryId, number>>;
};

// Aggregates of the full processing log and retained manifest, not the exploratory split.
export const preparedSplits = [
  {
    id: "train",
    name: "Train",
    targetGroupPercent: 70,
    attempted: 41792,
    noFace: 535,
    attemptedGroups: 15389,
    retainedGroups: 15353,
    retained: { wiki: 20598, inpainting: 6860, insight: 6852, text2img: 6886 },
  },
  {
    id: "val",
    name: "Validation",
    targetGroupPercent: 15,
    attempted: 8914,
    noFace: 111,
    attemptedGroups: 3298,
    retainedGroups: 3285,
    retained: { wiki: 4394, inpainting: 1471, insight: 1456, text2img: 1467 },
  },
  {
    id: "test",
    name: "Test",
    targetGroupPercent: 15,
    attempted: 8936,
    noFace: 104,
    attemptedGroups: 3298,
    retainedGroups: 3284,
    retained: { wiki: 4411, inpainting: 1471, insight: 1470, text2img: 1470 },
  },
] as const satisfies readonly SplitRecord[];

export function retainedCount(split: SplitRecord) {
  return Object.values(split.retained).reduce((sum, count) => sum + count, 0);
}

export const preparedDataset = {
  version: "Notebook 03 full finalization",
  splitSeed: 42,
  attempted: preparedSplits.reduce((sum, split) => sum + split.attempted, 0),
  noFace: preparedSplits.reduce((sum, split) => sum + split.noFace, 0),
  retained: preparedSplits.reduce(
    (sum, split) => sum + retainedCount(split),
    0,
  ),
  processingErrors: 0,
  crossSplitJpegHashesBeforeExclusion: 4,
  crossSplitCropRowsExcluded: 9,
  classBalanceRowsExcluded: 77,
  shards: 121,
  attemptedGroupOverlap: 0,
  attemptedSourceHashOverlap: 0,
  retainedGroupOverlap: 0,
  retainedSourceHashOverlap: 0,
  retainedJpegHashOverlap: 0,
} as const;

export const facePreparation = {
  detector: "YuNet",
  weightFile: "face_detection_yunet_2023mar.onnx",
  scoreThreshold: 0.6,
  nmsThreshold: 0.3,
  topK: 5000,
  detectionMaxSidePx: 640,
  margin: 0.25,
  outputSidePx: 224,
  jpegQuality: 92,
  jpegSubsampling: 0,
} as const;
