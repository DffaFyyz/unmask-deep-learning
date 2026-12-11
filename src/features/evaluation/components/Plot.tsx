import {
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import type { Point } from "@/features/research/evaluation/curves";

export type Trace = {
  label: string;
  color: string;
  dash?: string;
  points: readonly (Point | null)[];
  dots?: boolean;
  mark?: Point;
};

type Tick = { value: number; label: string };

function seriesPath(
  points: Trace["points"],
  scale: (point: Point) => [number, number],
) {
  let start = true;
  const parts: string[] = [];
  for (const point of points) {
    if (!point) {
      start = true;
      continue;
    }
    const [x, y] = scale(point);
    parts.push(`${start ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
    start = false;
  }
  return parts.join("");
}

const Series = memo(function Series({
  trace,
  scale,
}: {
  trace: Trace;
  scale: (point: Point) => [number, number];
}) {
  return (
    <g>
      <path
        d={seriesPath(trace.points, scale)}
        fill="none"
        stroke={trace.color}
        strokeWidth="2"
        strokeDasharray={trace.dash}
        strokeLinejoin="round"
      />
      {trace.dots &&
        trace.points.map((point, index) => {
          if (!point) return null;
          const [cx, cy] = scale(point);
          return (
            <circle key={index} cx={cx} cy={cy} r="3" fill={trace.color} />
          );
        })}
      {trace.mark &&
        (() => {
          const [cx, cy] = scale(trace.mark);
          return (
            <rect
              x={cx - 4}
              y={cy - 4}
              width="8"
              height="8"
              fill="var(--surface)"
              stroke={trace.color}
              strokeWidth="2"
            />
          );
        })()}
    </g>
  );
});

export function Plot({
  description,
  xLabel,
  yLabel,
  traces,
  xTicks,
  xMax = 1,
  xMin = 0,
  yMax = 1,
  reference,
  selected,
  cursor,
  boundary,
  tooltip,
  onInspect,
}: {
  description: string;
  xLabel: string;
  yLabel: string;
  traces: readonly Trace[];
  xTicks?: readonly Tick[];
  xMax?: number;
  xMin?: number;
  yMax?: number;
  reference?: "diagonal" | number;
  selected?: Point;
  cursor?: number;
  boundary?: number;
  tooltip?: readonly string[];
  onInspect?: (point: Point, plotRatio: number) => void;
}) {
  const id = useId();
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [hovering, setHovering] = useState(false);
  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, Math.round(entry.contentRect.width))),
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const height = Math.min(315, Math.max(230, width * 0.53));
  const left = 42;
  const right = width - 16;
  const top = 28;
  const bottom = height - 48;
  const plotWidth = right - left;
  const plotHeight = bottom - top;
  // Stable across pointer inspection updates so long paths are rendered once per scale.
  const scale = usePlotScale(
    left,
    bottom,
    plotWidth,
    plotHeight,
    xMin,
    xMax,
    yMax,
  );
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const ticks =
    xTicks ??
    steps.map((value) => ({
      value: xMin + (xMax - xMin) * value,
      label: value.toFixed(2),
    }));

  function inspect(event: PointerEvent<SVGSVGElement>) {
    if (!onInspect) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x =
      (((event.clientX - rect.left) * width) / rect.width - left) / plotWidth;
    const y =
      (bottom - ((event.clientY - rect.top) * height) / rect.height) /
      plotHeight;
    const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
    setHovering(inside && event.pointerType !== "touch");
    if (!inside) return;
    onInspect(
      { x: xMin + x * (xMax - xMin), y: y * yMax },
      plotWidth / plotHeight,
    );
  }

  const cursorX = cursor === undefined ? null : scale({ x: cursor, y: 0 })[0];
  const marker = selected ? scale(selected) : null;
  const boundaryX =
    boundary === undefined ? null : scale({ x: boundary, y: 0 })[0];
  return (
    <div ref={frame} className="evaluation-plot">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-labelledby={id}
        onPointerMove={(event) => {
          if (event.pointerType !== "touch") inspect(event);
        }}
        onPointerDown={inspect}
        onPointerLeave={() => setHovering(false)}
      >
        <title id={id}>{description}</title>
        <text x="0" y="13">
          {yLabel}
        </text>
        {steps.map((fraction) => {
          const y = bottom - fraction * plotHeight;
          return (
            <g key={fraction}>
              <line x1={left} x2={right} y1={y} y2={y} stroke="var(--border)" />
              <text x={left - 8} y={y + 4} textAnchor="end">
                {(fraction * yMax).toFixed(2)}
              </text>
            </g>
          );
        })}
        <line x1={left} x2={left} y1={top} y2={bottom} stroke="var(--border)" />
        {ticks.map(({ value, label }) => (
          <text
            key={value}
            x={scale({ x: value, y: 0 })[0]}
            y={bottom + 18}
            textAnchor="middle"
          >
            {label}
          </text>
        ))}
        <text x={(left + right) / 2} y={height - 5} textAnchor="middle">
          {xLabel}
        </text>
        {reference !== undefined && (
          <line
            x1={left}
            x2={right}
            y1={
              reference === "diagonal"
                ? bottom
                : scale({ x: 0, y: reference })[1]
            }
            y2={
              reference === "diagonal" ? top : scale({ x: 0, y: reference })[1]
            }
            stroke="var(--muted-foreground)"
            strokeDasharray="3 5"
          />
        )}
        {boundaryX !== null && (
          <line
            x1={boundaryX}
            x2={boundaryX}
            y1={top}
            y2={bottom}
            stroke="var(--muted-foreground)"
            strokeDasharray="2 5"
          />
        )}
        {cursorX !== null && (
          <line
            x1={cursorX}
            x2={cursorX}
            y1={top}
            y2={bottom}
            stroke="var(--muted-foreground)"
            opacity=".6"
          />
        )}
        {traces.map((trace) => (
          <Series key={trace.label} trace={trace} scale={scale} />
        ))}
        {marker && (
          <circle
            cx={marker[0]}
            cy={marker[1]}
            r="5"
            fill="var(--surface)"
            stroke="var(--foreground)"
            strokeWidth="2"
          />
        )}
      </svg>
      {hovering && tooltip && (
        <div
          className="evaluation-tooltip"
          aria-hidden="true"
          data-align={
            (marker?.[0] ?? cursorX ?? 0) > width / 2 ? "start" : "end"
          }
        >
          {tooltip.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function usePlotScale(
  left: number,
  bottom: number,
  width: number,
  height: number,
  min: number,
  max: number,
  ceiling: number,
) {
  return useCallback(
    ({ x, y }: Point): [number, number] => [
      left + ((x - min) / (max - min)) * width,
      bottom - (y / ceiling) * height,
    ],
    [left, bottom, width, height, min, max, ceiling],
  );
}

export function Legend({
  traces,
}: {
  traces: readonly Pick<Trace, "label" | "color" | "dash">[];
}) {
  return (
    <ul className="evaluation-legend">
      {traces.map(({ label, color, dash }) => (
        <li key={label}>
          <svg width="24" height="10" aria-hidden="true">
            <line
              x1="0"
              x2="24"
              y1="5"
              y2="5"
              stroke={color}
              strokeWidth="2"
              strokeDasharray={dash}
            />
          </svg>
          {label}
        </li>
      ))}
    </ul>
  );
}
