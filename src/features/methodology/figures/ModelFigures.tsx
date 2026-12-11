import { useState } from "react";
import {
  architectures,
  architectureIds,
  type ArchitectureId,
} from "@/features/research/research-data";
import { facePreparation } from "@/features/research/dataset-data";
import { Choices, Figure } from "../components/JournalElements";
import { formatCount } from "../format-count";

const options = architectureIds.map((id) => ({
  id,
  label: architectures[id].name,
}));
const explain = {
  resnet:
    "Convolutions pick up local patterns and build them into higher-level features. A residual block adds a shortcut to its learned transformation. That gives information and gradients a shorter path through a deep network.",
  efficientNet:
    "An MBConv block expands channels, filters each channel separately with a depthwise convolution, then projects to fewer channels. EfficientNet-B0 is the base of a family that scales depth, width and input resolution together.",
  deit: "The image is divided into 16 × 16 pixel patches. Patch projections become tokens, with positional information. Self-attention lets a token combine information from other regions before a classification token feeds the head.",
} satisfies Record<ArchitectureId, string>;

function Block({
  x,
  y,
  width,
  label,
}: {
  x: number;
  y: number;
  width: number;
  label: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height="36"
        rx="3"
        fill="var(--background)"
        stroke="var(--input)"
      />
      <text
        x={x + width / 2}
        y={y + 23}
        textAnchor="middle"
        fill="var(--foreground)"
      >
        {label}
      </text>
    </g>
  );
}

function ArchitectureDiagram({ id }: { id: ArchitectureId }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 376 134"
      className="mx-auto w-full max-w-xl font-mono text-[13px]"
    >
      {id === "resnet" && (
        <>
          <path
            d="M48 64V25h239v39M87 82h36m117 0h32m27 0h17"
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
          />
          <text x="166" y="19" textAnchor="middle" fill="var(--primary)">
            Shortcut
          </text>
          <Block x={8} y={64} width={79} label="Input" />
          <Block x={123} y={64} width={117} label="Convolutions" />
          <circle
            cx="287"
            cy="82"
            r="15"
            fill="var(--background)"
            stroke="var(--primary)"
          />
          <text x="287" y="87" textAnchor="middle" fill="var(--primary)">
            +
          </text>
          <Block x={316} y={64} width={58} label="Output" />
        </>
      )}
      {id === "efficientNet" && (
        <>
          <path
            d="M104 70h21m124 0h18"
            stroke="var(--primary)"
            strokeWidth="2"
          />
          <Block x={8} y={52} width={96} label="Expand" />
          <Block x={125} y={52} width={124} label="Depthwise" />
          <Block x={267} y={52} width={101} label="Project" />
          <text x="187" y="27" textAnchor="middle" fill="var(--primary)">
            MBConv · main path
          </text>
          <text
            x="187"
            y="111"
            textAnchor="middle"
            fill="var(--muted-foreground)"
          >
            Filter channels separately
          </text>
        </>
      )}
      {id === "deit" && (
        <>
          <path
            d="M96 66h30m107 0h23M291 48l58 32m-58 0 58-32m-58 0h58m-58 32h58"
            fill="none"
            stroke="var(--primary)"
          />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <rect
              key={i}
              x={27 + (i % 3) * 18}
              y={38 + Math.floor(i / 3) * 18}
              width="18"
              height="18"
              fill={i === 2 ? "var(--information)" : "var(--background)"}
              stroke="var(--input)"
            />
          ))}
          <Block x={126} y={48} width={107} label="Project" />
          {[291, 349].flatMap((x) =>
            [48, 80].map((y) => (
              <circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r="6"
                fill="var(--background)"
                stroke="var(--primary)"
              />
            )),
          )}
          <text
            x="54"
            y="111"
            textAnchor="middle"
            fill="var(--muted-foreground)"
          >
            Patches
          </text>
          <text
            x="320"
            y="111"
            textAnchor="middle"
            fill="var(--muted-foreground)"
          >
            Attention
          </text>
        </>
      )}
    </svg>
  );
}

export function ArchitectureExplorer() {
  const [id, setId] = useState<ArchitectureId>("resnet");
  const model = architectures[id];
  return (
    <Figure
      id="architecture-figure"
      number="06"
      title="Inside the backbone"
      kind="Conceptual diagrams"
      caption="These diagrams show the distinguishing operations. They omit layers and do not display measured feature activations or attention weights."
    >
      <Choices
        label="Model architecture"
        options={options}
        value={id}
        onChange={setId}
      />
      <div aria-live="polite">
        <ArchitectureDiagram id={id} />
        <p className="max-w-prose text-sm">{explain[id]}</p>
        <dl className="mt-5 flex flex-wrap gap-x-7 gap-y-3 text-sm">
          <div>
            <dt className="text-muted-foreground">ImageNet variant</dt>
            <dd className="font-mono text-xs break-all">{model.pretrained}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Total parameters</dt>
            <dd className="font-mono">{formatCount(model.total)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Input</dt>
            <dd className="font-mono">
              {facePreparation.outputSidePx} × {facePreparation.outputSidePx}{" "}
              RGB
            </dd>
          </div>
        </dl>
      </div>
    </Figure>
  );
}

const stageOptions = [
  { id: "head", label: "Stage 1 · Head only" },
  { id: "partial", label: "Stage 2 · Partial fine-tuning" },
] as const;

export function LayerExplorer() {
  const [id, setId] = useState<ArchitectureId>("resnet");
  const [stage, setStage] = useState<"head" | "partial">("head");
  const model = architectures[id];
  const trainable = model.trainable[stage === "head" ? 0 : 1];
  const layers = [
    { label: model.frozen, active: false },
    { label: model.fineTuned, active: stage === "partial" },
    { label: `Binary head (${model.head})`, active: true },
  ];
  return (
    <Figure
      id="layers-figure"
      number="07"
      title="Which weights can change?"
      kind="Run configuration · Grouped layers"
      caption="Groups are schematic and their widths do not represent parameter counts. In both CNNs, BatchNorm running statistics stay fixed even where affine weights can train."
    >
      <Choices
        label="Training architecture"
        options={options}
        value={id}
        onChange={setId}
      />
      <Choices
        label="Training stage"
        options={stageOptions}
        value={stage}
        onChange={setStage}
      />
      <div aria-live="polite">
        <ol className="grid gap-2 sm:grid-cols-3">
          {layers.map(({ label, active }) => (
            <li
              key={label}
              className={`border-t-2 p-3 ${active ? "border-primary bg-primary/10" : "border-input bg-background"}`}
            >
              <span
                className={`block font-mono text-xs ${active ? "text-primary" : "text-muted-foreground"}`}
              >
                {active ? "Trainable" : "Frozen"}
              </span>
              <span className="text-sm break-words">{label}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm">
          <span className="font-mono text-primary">
            {formatCount(trainable)}
          </span>{" "}
          of {formatCount(model.total)} parameters trainable (
          {((100 * trainable) / model.total).toFixed(3)}%).
        </p>
      </div>
    </Figure>
  );
}
