import {
  ArrowUpFromLine,
  FileImage,
  Scan,
  ScanFace,
  UserRound,
  X,
} from "lucide-react";
import { domAnimation, LazyMotion, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { lazy, Suspense, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AnalysisErrorCode } from "../analysis-contract";
import { imageAccept } from "../image-validation";
import { useDetector } from "../use-detector";
import { useReplay } from "../use-replay";
import { ImageViewer } from "./ImageViewer";
import { PredictionResult } from "./PredictionResult";
import { PreprocessingReplay } from "./PreprocessingReplay";

const SamplePicker =
  import.meta.env.DEV && import.meta.env.VITE_DETECTOR_MOCK === "true"
    ? lazy(() =>
        import("./SamplePicker").then(({ SamplePicker }) => ({
          default: SamplePicker,
        })),
      )
    : null;

const errorMessages: Record<AnalysisErrorCode, string> = {
  no_face:
    "No face was detected. Try a well-lit image with a clear, front-facing face.",
  multiple_faces:
    "More than one face was detected. Choose an image with a single face.",
  failed: "Analysis could not be completed. Try again or choose another image.",
  timeout: "The analysis request timed out. Try again or choose another image.",
  unavailable:
    "The analysis service is unavailable. You can still preview the image.",
};

export function DetectorWorkbench({ heading }: { heading: ReactNode }) {
  const detector = useDetector();
  const { image, request, validating } = detector;
  const runId = request.status === "complete" ? request.id : undefined;
  const result = request.status === "complete" ? request.result : undefined;
  const { phase, skip } = useReplay(runId);
  const reducedMotion = useReducedMotion();
  const replaying = !!result && phase !== "complete";
  const processing = request.status === "processing";
  const error = request.status === "error" ? request.code : undefined;
  const needsReplacement = error === "no_face" || error === "multiple_faces";
  const previewOnly = !detector.canAnalyze && !result;
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const viewerHeading = useRef<HTMLHeadingElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const pick = () => input.current?.click();

  function loadFiles(files: FileList | null) {
    void detector.selectFiles(files).then((accepted) => {
      if (accepted && !image) {
        window.requestAnimationFrame(() => {
          if (document.activeElement === document.body)
            viewerHeading.current?.focus();
        });
      }
    });
  }

  function clear() {
    detector.clear();
    window.requestAnimationFrame(() => choose.current?.focus());
  }

  function runAction() {
    if (validating) return;
    if (processing) detector.cancelAnalysis();
    else if (replaying) skip();
    else if (result) clear();
    else if (needsReplacement) pick();
    else if (detector.canAnalyze) void detector.start();
  }

  const status = validating
    ? "Checking image…"
    : processing
      ? "Waiting for the analysis response."
      : replaying
        ? "Analysis received. Replaying face preprocessing."
        : result
          ? `${result.simulated ? "Simulated analysis" : "Analysis"} complete. Predicted as ${result.prediction.className}.`
          : image
            ? `${image.label} selected.`
            : "";
  const issue = detector.fileError || (error && errorMessages[error]);
  const alert = issue && (
    <p
      role="alert"
      className="border-l-2 border-destructive pl-3 text-sm text-destructive"
    >
      {issue}
    </p>
  );

  return (
    <LazyMotion features={domAnimation} strict>
      <input
        ref={input}
        type="file"
        accept={imageAccept}
        hidden
        onChange={(event) => {
          loadFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
      <p role="status" className="sr-only">
        {status}
      </p>

      <div
        className={cn(
          "flex flex-1 flex-col",
          image
            ? "pt-7 pb-12 sm:pt-10 sm:pb-16"
            : "py-[clamp(1.5rem,4svh,2rem)]",
        )}
      >
        <div
          className={cn(
            "space-y-6",
            !image &&
              "mx-auto my-auto w-full max-w-224 text-center sm:space-y-7",
          )}
        >
          {heading}
          <div
            data-dragging={dragging}
            className={cn(
              "group/workbench rounded-lg border bg-surface data-[dragging=true]:border-primary",
              !image &&
                "data-[dragging=false]:hover:border-primary/40 data-[dragging=false]:focus-within:border-primary/40",
            )}
            onDragEnter={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              dragDepth.current++;
              setDragging(true);
            }}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={() => {
              dragDepth.current = Math.max(0, dragDepth.current - 1);
              if (!dragDepth.current) setDragging(false);
            }}
            onDrop={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              dragDepth.current = 0;
              setDragging(false);
              loadFiles(event.dataTransfer.files);
            }}
          >
            {image ? (
              <m.div
                initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-t-lg border-b px-4 py-2.5 sm:px-6">
                  <div className="flex min-w-0 flex-1 basis-45 items-center gap-3">
                    <FileImage
                      aria-hidden="true"
                      className="size-5 shrink-0 text-muted-foreground"
                    />
                    <div className="min-w-0">
                      <h2
                        id="viewer-title"
                        ref={viewerHeading}
                        tabIndex={-1}
                        className="font-sans text-sm font-semibold tracking-normal wrap-anywhere"
                      >
                        {image.label}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                        {image.dimensions.width} × {image.dimensions.height} px
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                    <Button variant="outline" onClick={pick}>
                      Replace image
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-muted-foreground hover:text-foreground"
                      onClick={clear}
                    >
                      <X aria-hidden="true" />
                      Remove image
                    </Button>
                  </div>
                </div>

                <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(17rem,29%)]">
                  <ImageViewer
                    image={image}
                    result={result}
                    runId={runId}
                    phase={phase}
                    dragging={dragging}
                  />
                  <section
                    aria-label="Analysis"
                    className="min-w-0 border-t p-4 sm:p-6 lg:border-t-0 lg:border-l"
                  >
                    {result ? (
                      phase === "complete" ? (
                        <PredictionResult result={result} />
                      ) : (
                        <PreprocessingReplay phase={phase} result={result} />
                      )
                    ) : (
                      <div className="space-y-3">
                        <p className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                          <ScanFace
                            aria-hidden="true"
                            className="size-4 text-primary"
                          />
                          Analysis
                        </p>
                        <h2 className="text-2xl">
                          {validating
                            ? "Checking image…"
                            : processing
                              ? "Analyzing image"
                              : error
                                ? "Analysis interrupted"
                                : previewOnly
                                  ? "Image preview"
                                  : "Ready to analyze"}
                        </h2>
                        {processing && (
                          <p className="text-sm text-muted-foreground">
                            Waiting for the analysis response.
                          </p>
                        )}
                        {!error && !validating && !processing && (
                          <p
                            id="analysis-hint"
                            className="text-sm text-muted-foreground"
                          >
                            {previewOnly
                              ? SamplePicker
                                ? "Uploads are preview-only. Try a sample below to see a simulated analysis."
                                : "Analysis is unavailable right now. You can still inspect the original image."
                              : SamplePicker && image.input.kind === "sample"
                                ? "This sample replays a scripted result. No model runs."
                                : "See the face crop used for the prediction and the scores for each class."}
                          </p>
                        )}
                      </div>
                    )}
                    {alert && <div className="mt-4">{alert}</div>}
                    <div className="mt-5">
                      <Button
                        variant={
                          processing || result || previewOnly
                            ? "outline"
                            : "default"
                        }
                        className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                        aria-disabled={
                          (previewOnly && !needsReplacement) || validating
                        }
                        aria-describedby={
                          previewOnly && !error && !validating
                            ? "analysis-hint"
                            : undefined
                        }
                        onClick={runAction}
                      >
                        {!processing && !result && !needsReplacement && (
                          <ScanFace aria-hidden="true" />
                        )}
                        {processing
                          ? "Cancel analysis"
                          : replaying
                            ? "Skip replay"
                            : result
                              ? "Start new analysis"
                              : needsReplacement
                                ? "Choose another image"
                                : error
                                  ? "Retry analysis"
                                  : "Analyze image"}
                      </Button>
                    </div>
                  </section>
                </div>
              </m.div>
            ) : (
              <section
                aria-labelledby="upload-title"
                className="flex min-h-68 flex-col items-center justify-center px-4 py-6 text-center sm:min-h-[clamp(18rem,44svh,24rem)] sm:px-6 sm:py-8"
              >
                <div
                  aria-hidden="true"
                  className="relative mb-3 grid size-16 place-items-center text-primary sm:mb-4 sm:size-18"
                >
                  <Scan
                    className="absolute inset-0 size-full transition-transform duration-(--motion-fast) ease-(--motion-ease) motion-safe:group-hover/workbench:scale-105 motion-safe:group-data-[dragging=true]/workbench:scale-95"
                    strokeWidth={1}
                  />
                  <UserRound
                    className="size-7 text-muted-foreground group-data-[dragging=true]/workbench:text-primary"
                    strokeWidth={1.25}
                  />
                </div>
                <h2 id="upload-title" className="text-[1.75rem] sm:text-[2rem]">
                  {dragging
                    ? "Release to load the image"
                    : "Drop a face image here"}
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Use a clear photo with one visible face.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button
                    ref={choose}
                    onClick={pick}
                    aria-describedby="upload-formats"
                  >
                    <ArrowUpFromLine aria-hidden="true" />
                    Choose image
                  </Button>
                  {validating && (
                    <Button variant="ghost" onClick={clear}>
                      Cancel image selection
                    </Button>
                  )}
                </div>
                <p
                  id="upload-formats"
                  className="mt-3 font-mono text-xs text-muted-foreground"
                >
                  JPEG, PNG or WebP{" "}
                  <span aria-hidden="true" className="px-1">
                    ·
                  </span>{" "}
                  Up to 10 MB
                </p>
                {validating && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    Checking image…
                  </p>
                )}
                {alert && <div className="mt-4 text-left">{alert}</div>}
              </section>
            )}
          </div>
        </div>

        {SamplePicker && (
          <Suspense fallback={null}>
            <SamplePicker
              selected={
                image?.input.kind === "sample" ? image.input.id : undefined
              }
              onSelect={(sample) => {
                detector.selectSample(sample);
                window.requestAnimationFrame(() =>
                  viewerHeading.current?.focus(),
                );
              }}
            />
          </Suspense>
        )}
      </div>
    </LazyMotion>
  );
}
