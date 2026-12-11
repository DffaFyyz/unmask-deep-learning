import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  connectedGroups,
  duplicateScenarios,
  groupLinks,
  groups,
} from "../simulations";
import { Choices, Figure } from "../components/JournalElements";

const scenarios = ["exact", "similar", "unrelated"] as const;
const options = scenarios.map((id) => ({
  id,
  label: duplicateScenarios[id].label,
}));

function SampleDrawing({
  variant,
}: {
  variant: "portrait" | "compressed" | "mountain";
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 82"
      className="aspect-[120/82] w-full border bg-background"
    >
      {variant === "mountain" ? (
        <path
          d="M6 73 38 23l20 33 17-17 39 34Z"
          fill="var(--secondary)"
          stroke="var(--information)"
        />
      ) : (
        <>
          <path d="M25 80c3-17 16-25 35-25s32 8 35 25" fill="var(--input)" />
          <ellipse
            cx="60"
            cy="35"
            rx="18"
            ry="22"
            fill="var(--muted-foreground)"
          />
          <path d="M51 33h4m10 0h4m-14 13h10" stroke="var(--background)" />
          {variant === "compressed" && (
            <path
              d="M22 22h76M22 47h76M42 5v72M77 5v72"
              stroke="var(--background)"
              opacity=".35"
            />
          )}
        </>
      )}
    </svg>
  );
}

export function DuplicateComparison() {
  const [scenario, setScenario] = useState<(typeof scenarios)[number]>("exact");
  const sample = duplicateScenarios[scenario];
  return (
    <Figure
      id="duplicate-figure"
      number="03a"
      title="Two kinds of similarity"
      kind="Educational simulation"
      caption="The drawings stand in for files. No hashes or distances were computed for this figure."
    >
      <Choices
        label="Duplicate comparison scenario"
        options={options}
        value={scenario}
        onChange={setScenario}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="grid grid-cols-2 gap-2 font-mono text-xs text-muted-foreground">
          <div>
            <SampleDrawing variant="portrait" />
            <span>File A</span>
          </div>
          <div>
            <SampleDrawing
              variant={
                scenario === "exact"
                  ? "portrait"
                  : scenario === "similar"
                    ? "compressed"
                    : "mountain"
              }
            />
            <span>File B</span>
          </div>
        </div>
        <div aria-live="polite">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">SHA-256</dt>
              <dd className="font-medium">
                {sample.sameBytes ? "Matches" : "Differs"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Appearance</dt>
              <dd className="font-medium">{sample.appearance}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">{sample.result}</p>
        </div>
      </div>
    </Figure>
  );
}

export function GroupMerging() {
  const [step, setStep] = useState(0);
  const links = groupLinks.slice(0, step);
  const components = connectedGroups(links);
  const next = groupLinks[step];
  return (
    <Figure
      id="union-figure"
      number="03b"
      title="Following links across groups"
      kind="Educational simulation"
      caption="A and C end up together through B. The algorithm needs no direct match between A and C to keep them in the same partition."
    >
      <svg
        aria-hidden
        viewBox="0 0 360 95"
        className="mx-auto w-full max-w-md font-mono"
      >
        {groups.slice(1).map((group, index) => (
          <path
            key={group}
            d={`M${67 + index * 120} 46h106`}
            stroke={index < step ? "var(--primary)" : "var(--input)"}
            strokeWidth="2"
            strokeDasharray={index < step ? undefined : "4 6"}
          />
        ))}
        {groups.map((group, index) => (
          <g key={group} transform={`translate(${60 + 120 * index} 46)`}>
            <circle
              r="25"
              fill="var(--background)"
              stroke={
                components.some(
                  (component) =>
                    component.length > 1 && component.includes(group),
                )
                  ? "var(--primary)"
                  : "var(--input)"
              }
            />
            <text
              textAnchor="middle"
              y="5"
              fill="var(--foreground)"
              fontSize="16"
            >
              {group}
            </text>
          </g>
        ))}
      </svg>
      <p
        aria-live="polite"
        className="mb-3 text-center font-mono text-xs text-primary"
      >
        {links.length
          ? `Confirmed: ${links.map(([a, b]) => `${a} + ${b}`).join(", ")}. `
          : "No confirmed links. "}
        {components.length}{" "}
        {components.length === 1 ? "component" : "components"}:{" "}
        {components.map((members) => members.join(" + ")).join(" | ")}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          type="button"
          aria-disabled={!next}
          onClick={() => next && setStep(step + 1)}
        >
          {next ? `Confirm ${next[0]} + ${next[1]}` : "All links confirmed"}
        </Button>
        <Button type="button" variant="outline" onClick={() => setStep(0)}>
          Reset
        </Button>
      </div>
    </Figure>
  );
}
