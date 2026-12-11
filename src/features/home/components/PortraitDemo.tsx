import { Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { portraitDemo, portraitRect } from "../portrait-demo";
import { usePortraitPlayback } from "../use-portrait-playback";
import "./portrait-demo.css";

export function PortraitDemo() {
  const { stage, playing, paused, togglePaused } = usePortraitPlayback();
  const { sourceSize, inputSize, face, crop } = portraitDemo;
  const [x, y, side] = crop;
  const shift = (start: number) =>
    `${((sourceSize / 2 - start - side / 2) / side) * 100}%`;
  const extractionStyle = {
    ...portraitRect(crop),
    "--extract-x": shift(x),
    "--extract-y": shift(y),
    "--extract-scale": (sourceSize * 0.82) / side,
  } as CSSProperties;

  return (
    <figure
      data-playing={playing}
      className="portrait-demo overflow-hidden rounded-lg border bg-surface"
    >
      <div className="flex min-h-12 items-center justify-between gap-3 px-3 sm:px-4">
        <span className="font-mono text-xs text-foreground sm:text-sm">
          The anatomy of an image
        </span>
        <button
          type="button"
          onClick={togglePaused}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-1.5 text-xs text-muted-foreground hover:text-foreground motion-reduce:hidden"
          aria-controls="portrait-playback"
        >
          {paused ? (
            <Play size={14} aria-hidden />
          ) : (
            <Pause size={14} aria-hidden />
          )}
          {paused ? "Resume" : "Pause"}
          <span className="sr-only"> preprocessing demo</span>
        </button>
      </div>

      <div
        ref={stage}
        id="portrait-playback"
        className="relative isolate aspect-square overflow-hidden border-y bg-background"
      >
        <img
          src={portraitDemo.sourceImage}
          width={sourceSize}
          height={sourceSize}
          fetchPriority="high"
          alt="NASA portrait of astronaut Eileen Collins"
          className="block size-full"
        />
        <div
          aria-hidden="true"
          className="portrait-track portrait-mask absolute border border-dashed border-primary"
          style={portraitRect(crop)}
        />
        <div
          aria-hidden="true"
          className="portrait-track portrait-face absolute ring-1 ring-primary/55 ring-inset"
          style={portraitRect(face)}
        >
          <span className="absolute -top-px -left-px size-3 border-t-2 border-l-2 border-primary" />
          <span className="absolute -top-px -right-px size-3 border-t-2 border-r-2 border-primary" />
          <span className="absolute -right-px -bottom-px size-3 border-r-2 border-b-2 border-primary" />
          <span className="absolute -bottom-px -left-px size-3 border-b-2 border-l-2 border-primary" />
          <span className="absolute bottom-full left-0 mb-1 rounded-sm bg-background px-1.5 py-0.5 font-mono text-[0.625rem] whitespace-nowrap text-primary sm:text-xs">
            FACE_01 / YuNet
          </span>
        </div>
        <div
          aria-hidden="true"
          className="portrait-track portrait-matte absolute inset-0 bg-background"
        />
        <img
          src={portraitDemo.cropImage}
          width={inputSize}
          height={inputSize}
          alt=""
          className="portrait-track portrait-extraction absolute"
          style={extractionStyle}
        />
      </div>

      <figcaption>
        <div
          aria-hidden="true"
          className="grid grid-cols-3 divide-x border-b font-mono text-[0.625rem] text-muted-foreground sm:text-xs"
        >
          <span className="portrait-stage portrait-stage-source px-2 py-2.5 sm:px-3">
            01 Source
          </span>
          <span className="portrait-stage portrait-stage-face px-2 py-2.5 sm:px-3">
            02 Face + crop
          </span>
          <span className="portrait-stage portrait-stage-input px-2 py-2.5 sm:px-3">
            03 224 × 224
          </span>
        </div>
        <span className="sr-only">
          The demo shows the original portrait, the YuNet face box, and a
          separate crop region that becomes a 224 by 224 RGB input.
        </span>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-xs text-muted-foreground sm:px-4">
          <span>Preprocessing demo · No live analysis</span>
          <a
            href={portraitDemo.sourceUrl}
            className="underline decoration-border underline-offset-4 hover:text-foreground"
          >
            {portraitDemo.credit}
          </a>
        </div>
      </figcaption>
    </figure>
  );
}
