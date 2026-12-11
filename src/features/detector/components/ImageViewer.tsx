import { Aperture, Crop, ScanFace } from "lucide-react";
import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useLayoutEffect, useRef, useState } from "react";
import type { AnalysisResult, Dimensions } from "../analysis-contract";
import { containImage, mapSourceRect } from "../image-geometry";
import type { PreparedImage } from "../image-validation";
import type { ReplayPhase } from "../use-replay";

type View = "original" | "crop" | "gradCam";
const views = [
  { id: "original", label: "Original", Icon: Aperture },
  { id: "crop", label: "Face crop", Icon: Crop },
  { id: "gradCam", label: "Grad-CAM", Icon: ScanFace },
] as const;

const phases = {
  isolate: "Crop region",
  crop: "Preparing model input",
};

const faceCorners = [
  "top-0 left-0 border-t-2 border-l-2",
  "top-0 right-0 border-t-2 border-r-2",
  "bottom-0 right-0 border-r-2 border-b-2",
  "bottom-0 left-0 border-b-2 border-l-2",
];

const imageClass =
  "pointer-events-none absolute inset-0 size-full object-contain";
const artifactClass =
  "pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 object-contain";
const ease = [0.2, 0.7, 0.3, 1] as const;

export function ImageViewer({
  image,
  result,
  runId,
  phase,
  dragging,
}: {
  image: PreparedImage;
  result?: AnalysisResult;
  runId?: number;
  phase: ReplayPhase;
  dragging: boolean;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [frame, setFrame] = useState<Dimensions>();
  const [inspection, setInspection] = useState<{ runId: number; view: View }>();
  const [annotatedRun, setAnnotatedRun] = useState<number>();
  const complete = result && phase === "complete";
  const view =
    complete && runId !== undefined
      ? inspection?.runId === runId
        ? inspection.view
        : "crop"
      : "original";

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    setFrame({ width: element.clientWidth, height: element.clientHeight });
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setFrame({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const display =
    frame && containImage(result?.source ?? image.dimensions, frame);
  const face = display && result && mapSourceRect(result.face.box, display);
  const crop = display && result && mapSourceRect(result.crop.region, display);
  const cropSize = frame && Math.min(frame.width, frame.height) * 0.88;
  const gradCam = result?.gradCam?.imageUrl;
  const artifact = view === "crop" ? result?.crop.imageUrl : gradCam;
  const originalVisible = !complete || view === "original";
  const animatingCrop =
    phase === "crop" && display && frame && crop && cropSize;
  const cropScale =
    crop && cropSize ? cropSize / Math.max(crop.width, crop.height) : 1;
  const showingAnnotation =
    complete && view === "original" && annotatedRun === runId;
  const isolating = phase === "isolate";
  const annotation = isolating ? crop : face;
  const showBox = phase === "detect" || isolating || showingAnnotation;
  const animateInspection =
    !reducedMotion && !!complete && inspection?.runId === runId;
  const showFaceCaption = (phase === "detect" || showingAnnotation) && !!face;
  const imageBounds = display && {
    left: display.x,
    top: display.y,
    width: display.width,
    height: display.height,
  };

  return (
    <section aria-label="Image viewer" className="min-w-0">
      <div
        ref={stage}
        className="relative isolate grid h-[clamp(14rem,min(62vw,55svh),30rem)] place-items-center overflow-hidden bg-background"
      >
        {originalVisible && (
          <m.img
            alt="Original image"
            src={image.url}
            className={imageClass}
            style={{ imageOrientation: "from-image" }}
            initial={animateInspection ? { opacity: 0.35 } : false}
            animate={{ opacity: animatingCrop ? 0 : 1 }}
            transition={{ duration: 0.22, ease }}
          />
        )}

        {display && annotation && showBox && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute overflow-hidden"
            style={imageBounds}
          >
            <m.div
              key={phase}
              className={
                isolating
                  ? "absolute border border-dashed border-primary"
                  : "absolute ring-1 ring-primary/60 ring-inset"
              }
              style={{
                left: annotation.x - display.x,
                top: annotation.y - display.y,
                width: annotation.width,
                height: annotation.height,
                boxShadow: isolating
                  ? "0 0 0 200vmax rgb(0 0 0 / 0.58)"
                  : undefined,
              }}
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18, ease }}
            >
              {!isolating &&
                faceCorners.map((corner) => (
                  <span
                    key={corner}
                    className={`absolute h-[min(33%,0.875rem)] w-[min(33%,0.875rem)] border-primary drop-shadow-[0_1px_1px_rgb(0_0_0/0.8)] ${corner}`}
                  />
                ))}
            </m.div>
          </div>
        )}

        {animatingCrop && result && (
          <>
            <m.div
              aria-hidden="true"
              className="pointer-events-none absolute bg-black"
              style={imageBounds}
              initial={{ opacity: 0.58 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.22, ease }}
            />
            <m.div
              aria-hidden="true"
              className="absolute origin-top-left overflow-hidden"
              style={{
                left: crop.x,
                top: crop.y,
                width: crop.width,
                height: crop.height,
              }}
              initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
              animate={{
                x: (frame.width - crop.width * cropScale) / 2 - crop.x,
                y: (frame.height - crop.height * cropScale) / 2 - crop.y,
                scale: cropScale,
                opacity: [1, 1, 0],
              }}
              transition={{
                duration: 1,
                ease,
                opacity: { duration: 1.14, times: [0, 0.72, 1] },
              }}
            >
              <img
                alt=""
                src={image.url}
                className="pointer-events-none absolute max-w-none object-contain"
                style={{
                  left: display.x - crop.x,
                  top: display.y - crop.y,
                  width: display.width,
                  height: display.height,
                  imageOrientation: "from-image",
                }}
              />
            </m.div>
            <m.img
              aria-hidden="true"
              alt=""
              src={result.crop.imageUrl}
              className={artifactClass}
              style={{ width: cropSize, height: cropSize }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.77, duration: 0.36, ease }}
            />
          </>
        )}

        {complete && view !== "original" && (
          <ArtifactImage
            key={`${runId}-${view}`}
            url={artifact}
            size={cropSize}
            isCrop={view === "crop"}
            animateIn={animateInspection}
          />
        )}

        {showFaceCaption && (
          <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-sm border bg-surface px-2.5 py-1 text-xs">
            <span aria-hidden="true" className="font-mono text-primary">
              FACE_01
            </span>
            <span className="text-muted-foreground">Face box</span>
          </span>
        )}
        {result && (phase === "isolate" || phase === "crop") && (
          <span className="absolute bottom-3 left-3 rounded-sm border bg-surface px-2.5 py-1 font-mono text-xs text-primary">
            {phases[phase]}
          </span>
        )}
        {dragging && (
          <span className="pointer-events-none absolute top-3 right-3 rounded-sm bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground">
            Drop to replace image
          </span>
        )}
      </div>

      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 border-t px-4 sm:px-6">
        {complete && runId !== undefined ? (
          <>
            <div
              role="group"
              aria-label="Image view"
              className="flex flex-wrap gap-x-2 sm:gap-x-3"
            >
              {views.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setInspection({ runId, view: id })}
                  className="inline-flex min-h-11 items-center gap-1.5 border-b-2 border-transparent px-0.5 text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:border-primary aria-pressed:text-primary sm:px-1.5"
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
            {view === "original" ? (
              <button
                type="button"
                aria-pressed={showingAnnotation}
                onClick={() =>
                  setAnnotatedRun(showingAnnotation ? undefined : runId)
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground aria-pressed:bg-secondary aria-pressed:text-primary"
              >
                <ScanFace aria-hidden="true" className="size-3.5" />
                Face box
              </button>
            ) : (
              <span className="flex min-h-11 items-center px-2 font-mono text-xs text-muted-foreground tabular-nums">
                {view === "crop"
                  ? `${result.model.input.width} × ${result.model.input.height} px`
                  : "Explainability"}
              </span>
            )}
          </>
        ) : (
          <p className="flex items-center gap-2 py-2 font-mono text-xs text-muted-foreground">
            <Aperture aria-hidden="true" className="size-3.5" />
            {result ? "Preprocessing replay" : "Original image"}
          </p>
        )}
      </div>
      {complete && view === "gradCam" && (
        <p className="border-t px-4 py-3 text-sm text-muted-foreground sm:px-6">
          Grad-CAM highlights regions that contributed to the prediction. It
          cannot identify exact altered pixels or establish that the image was
          manipulated.
        </p>
      )}
    </section>
  );
}

function ArtifactImage({
  url,
  size,
  isCrop,
  animateIn,
}: {
  url?: string;
  size?: number;
  isCrop: boolean;
  animateIn: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <p className="px-6 text-center text-sm text-muted-foreground">
        {isCrop
          ? "The face crop could not be displayed."
          : "Grad-CAM is unavailable for this analysis."}
      </p>
    );
  }
  return (
    <m.img
      src={url}
      alt={
        isCrop
          ? "Cropped facial image used as model input"
          : "Grad-CAM visualization for the facial crop"
      }
      className={artifactClass}
      style={{ width: size, height: size }}
      initial={animateIn ? { opacity: 0.35 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease }}
      onError={() => setFailed(true)}
    />
  );
}
