import { useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { portraitDemo, portraitRect } from "@/features/home/portrait-demo";
import { facePreparation } from "@/features/research/dataset-data";
import { trainingProtocol } from "@/features/research/research-data";
import { Choices, Figure } from "../components/JournalElements";
import { faceStages, moveFaceStage } from "../simulations";

const { outputSidePx, detector, margin } = facePreparation;
const descriptions = [
  "Decode the image, apply EXIF orientation, and convert it to RGB for consistent channel order.",
  `${detector} locates faces on a BGR copy. The largest box by area is mapped back to the upright source. Lime brackets mark the detection.`,
  `Center a square on the face and add a ${margin * 100}% margin per side relative to the longer side of the face box. The dashed outline marks the actual crop. If the square extends beyond the image, repeat the nearest border pixels.`,
  `Resize the square to ${outputSidePx} × ${outputSidePx}. The saved training inputs were RGB JPEGs. This figure reuses an offline WebP demonstration crop.`,
  "Convert RGB pixels into a channels-first tensor in [0, 1], then subtract the ImageNet mean and divide by the standard deviation for each channel. The photo remains visible as a reference for the tensor.",
];
const faceOptions = faceStages.map((label) => ({ id: label, label }));
const [cropX, cropY, cropWidth, cropHeight] = portraitDemo.crop;
const cropOffset = (center: number) =>
  `${100 * (center / portraitDemo.sourceSize - 0.5)}%`;
const cropMotion = {
  "--crop-x": cropOffset(cropX + cropWidth / 2),
  "--crop-y": cropOffset(cropY + cropHeight / 2),
  "--crop-scale": cropWidth / portraitDemo.sourceSize,
} as CSSProperties;
const corners = [
  "top-0 left-0 border-t-2 border-l-2",
  "top-0 right-0 border-t-2 border-r-2",
  "bottom-0 left-0 border-b-2 border-l-2",
  "bottom-0 right-0 border-b-2 border-r-2",
];

export function FaceSequence() {
  const [stage, setStage] = useState(0);
  const [replay, setReplay] = useState(0);
  return (
    <Figure
      id="face-figure"
      number="05a"
      title="From photograph to model input"
      kind="Offline demonstration"
      caption={
        <>
          <a
            href={portraitDemo.sourceUrl}
            className="text-primary underline underline-offset-4"
          >
            NASA photograph of Eileen Collins
          </a>
          . Box and crop come from an offline YuNet run on this portrait. No
          dataset image, live detection, or prediction is shown.
        </>
      }
    >
      <Choices
        label="Preprocessing stage"
        options={faceOptions}
        value={faceStages[stage]}
        onChange={(value) => setStage(faceStages.indexOf(value))}
      />
      <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-6">
        <div className="relative isolate aspect-square w-full max-w-80 overflow-hidden border bg-background">
          {stage < 3 ? (
            <>
              <img
                src={portraitDemo.sourceImage}
                alt="Eileen Collins in an astronaut suit"
                width={320}
                height={320}
                loading="lazy"
                className="size-full"
              />
              {stage === 2 && (
                <span
                  aria-hidden
                  className="absolute border-2 border-dashed border-white shadow-[0_0_0_100vmax_#0008]"
                  style={portraitRect(portraitDemo.crop)}
                />
              )}
              {stage >= 1 && (
                <span
                  aria-hidden
                  className="absolute"
                  style={portraitRect(portraitDemo.face)}
                >
                  {corners.map((corner) => (
                    <i
                      key={corner}
                      className={`absolute size-3 border-primary ${corner}`}
                    />
                  ))}
                </span>
              )}
            </>
          ) : (
            <img
              key={replay}
              src={portraitDemo.cropImage}
              alt="Corresponding square crop centered on Collins’s face"
              width={224}
              height={224}
              loading="lazy"
              style={cropMotion}
              className={`size-full ${stage === 3 ? "journal-crop-enter" : ""}`}
            />
          )}
        </div>
        <div className="flex flex-col gap-4">
          <div aria-live="polite">
            <p className="font-mono text-xs text-primary">
              Step {stage + 1} of {faceStages.length}
            </p>
            <p className="mt-2 text-sm">{descriptions[stage]}</p>
            {stage === 2 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Lime corners: detected face. White dashes: crop boundary. This
                portrait needs no padding.
              </p>
            )}
            {stage === 4 && (
              <p className="mt-2 font-mono text-xs text-muted-foreground">
                Shape: 3 × {outputSidePx} × {outputSidePx} (channels × height ×
                width)
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              aria-disabled={stage === 0}
              onClick={() => setStage(moveFaceStage(stage, -1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              aria-disabled={stage === faceStages.length - 1}
              onClick={() => setStage(moveFaceStage(stage, 1))}
            >
              Next stage
            </Button>
            {stage === 3 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setReplay((value) => value + 1)}
              >
                Replay crop
              </Button>
            )}
          </div>
        </div>
      </div>
    </Figure>
  );
}

const augmentation = trainingProtocol.augmentation;
const augmentations = [
  {
    id: "flip",
    label: "Flip",
    description: `Mirror horizontally with ${augmentation.flipProbability * 100}% probability. The preview shows the flipped outcome.`,
  },
  {
    id: "rotate",
    label: "Rotate",
    description: `Sample an angle within ±${augmentation.rotationDegrees}°. Training used bilinear interpolation and RGB fill (${augmentation.rotationFill.join(", ")}).`,
  },
  {
    id: "brightness",
    label: "Brightness",
    description: `Brightness factor varies by up to ±${augmentation.brightness * 100}%.`,
  },
  {
    id: "contrast",
    label: "Contrast",
    description: `Contrast factor varies by up to ±${augmentation.contrast * 100}%.`,
  },
] as const;

export function AugmentationComparison() {
  const [mode, setMode] =
    useState<(typeof augmentations)[number]["id"]>("flip");
  const [values, setValues] = useState<
    Record<"rotate" | "brightness" | "contrast", number>
  >({
    rotate: augmentation.rotationDegrees,
    brightness: augmentation.brightness * 100,
    contrast: -augmentation.contrast * 100,
  });
  const option =
    augmentations.find(({ id }) => id === mode) ?? augmentations[0];
  const limit =
    mode === "rotate"
      ? augmentation.rotationDegrees
      : mode === "flip"
        ? 0
        : augmentation[mode] * 100;
  const effect: Record<typeof mode, CSSProperties> = {
    flip: { transform: "scaleX(-1)" },
    rotate: { transform: `rotate(${values.rotate}deg)` },
    brightness: { filter: `brightness(${100 + values.brightness}%)` },
    contrast: { filter: `contrast(${100 + values.contrast}%)` },
  };
  return (
    <Figure
      id="augmentation-figure"
      number="05b"
      title="Training variations"
      kind="Illustrative preview"
      caption="The controls preview each operation separately in CSS. The training pipeline samples these operations before tensor conversion. Validation and test use only RGB conversion, tensor conversion, and normalization on the prepared crops."
    >
      <Choices
        label="Training augmentation"
        options={augmentations}
        value={mode}
        onChange={setMode}
      />
      <div className="grid max-w-md grid-cols-2 gap-3">
        <div>
          <img
            src={portraitDemo.cropImage}
            alt="Unmodified face crop"
            width={224}
            height={224}
            loading="lazy"
            className="aspect-square w-full border"
          />
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            Original crop
          </p>
        </div>
        <div>
          <div
            className="aspect-square overflow-hidden border"
            style={{
              backgroundColor: `rgb(${augmentation.rotationFill.join(",")})`,
            }}
          >
            <img
              src={portraitDemo.cropImage}
              alt={`Face crop with ${option.label.toLowerCase()} applied`}
              width={224}
              height={224}
              loading="lazy"
              className="size-full"
              style={effect[mode]}
            />
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {option.label} preview
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm" aria-live="polite">
        {option.description}
      </p>
      {mode !== "flip" && (
        <label className="mt-3 flex max-w-md items-center gap-3 text-sm">
          <span>{option.label}</span>
          <input
            type="range"
            min={-limit}
            max={limit}
            value={values[mode]}
            aria-valuetext={`${values[mode]} ${mode === "rotate" ? "degrees" : "percent"}`}
            onChange={(event) =>
              setValues({
                ...values,
                [mode]: event.currentTarget.valueAsNumber,
              })
            }
            className="min-h-11 min-w-0 flex-1 accent-primary"
          />
          <span aria-hidden className="w-10 font-mono">
            {values[mode]}
            {mode === "rotate" ? "°" : "%"}
          </span>
        </label>
      )}
    </Figure>
  );
}
