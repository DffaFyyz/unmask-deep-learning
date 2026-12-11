import { useState } from "react";
import { demoPartitions, simulateSplit, type SplitMode } from "../simulations";
import { Choices, Figure } from "../components/JournalElements";

const options = [
  { id: "image", label: "Random image-level example" },
  { id: "group", label: "Group-aware example" },
] as const;

const groupStyle = {
  A: "border-information/60 text-information",
  B: "border-warning/60 text-warning",
  C: "border-muted-foreground/60 text-foreground",
};

export function SplitComparison() {
  const [mode, setMode] = useState<SplitMode>("image");
  const { images, crossing } = simulateSplit(mode);
  return (
    <Figure
      id="split-figure"
      number="04"
      title="Same images, different boundaries"
      kind="Educational simulation"
      caption="Both examples contain the same six images. The equal partition sizes are for demonstration. Some random assignments would keep these groups together by chance."
    >
      <Choices
        label="Split method"
        options={options}
        value={mode}
        onChange={setMode}
      />
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {demoPartitions.map((partition) => (
          <div
            key={partition}
            className="border-t-2 border-input bg-background p-2 sm:p-3"
          >
            <p className="text-xs font-medium sm:text-sm">{partition}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {images
                .filter((image) => image.partition === partition)
                .map(({ id, group }) => (
                  <li
                    key={id}
                    className={`rounded-sm border px-1.5 py-1 font-mono text-xs ${groupStyle[group]}`}
                  >
                    <span className="sr-only">Group </span>
                    {id}
                    {crossing.includes(group) && (
                      <span className="sr-only"> crosses partitions</span>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      <p aria-live="polite" className="mt-3 text-sm">
        {crossing.length
          ? `Groups crossing boundaries: ${crossing.join(", ")}.`
          : "No source group crosses a boundary."}
      </p>
    </Figure>
  );
}
