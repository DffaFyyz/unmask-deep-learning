import { useState } from "react";
import { ArrowDown, Link2 } from "lucide-react";
import {
  classNames,
  datasetCategories,
  rawImageCount,
} from "@/features/research/dataset-data";
import { Choices, Figure } from "../components/JournalElements";
import { formatCount } from "../format-count";

type CategoryId = (typeof datasetCategories)[number]["id"];
const options = datasetCategories.map(({ id, name }) => ({ id, label: name }));
const realImageCount = datasetCategories
  .filter(({ label }) => label === 0)
  .reduce((sum, entry) => sum + entry.rawImages, 0);

export function DatasetExplorer() {
  const [id, setId] = useState<CategoryId>("wiki");
  const category =
    datasetCategories.find((entry) => entry.id === id) ?? datasetCategories[0];
  const labelCount = datasetCategories
    .filter(({ label }) => label === category.label)
    .reduce((sum, entry) => sum + entry.rawImages, 0);
  return (
    <Figure
      id="raw-dataset-figure"
      number="02"
      title="Inside the four archives"
      kind="Notebook 01 · Raw dataset"
      caption="The lower diagram uses invented path identifiers. Archive counts and class labels are from the raw manifest."
    >
      <Choices
        label="Dataset category"
        options={options}
        value={id}
        onChange={setId}
      />
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div aria-live="polite" className="border-l-2 border-primary pl-3">
          <p className="font-mono text-xs text-muted-foreground">
            {category.id}.zip
          </p>
          <p className="mt-1 font-display text-4xl font-semibold tabular-nums">
            {formatCount(category.rawImages)}
          </p>
          <p
            className={
              category.label === 0 ? "text-success" : "text-destructive"
            }
          >
            {classNames[category.label]} ({category.label})
          </p>
          <p className="mt-2 text-sm">{category.origin}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            This archive contains{" "}
            {((category.rawImages / labelCount) * 100).toFixed(1)}% of the{" "}
            {classNames[category.label]} class.
          </p>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">
            {formatCount(rawImageCount)} raw files
          </p>
          <div aria-hidden className="grid grid-cols-4 gap-1">
            {datasetCategories.map((entry) => (
              <div
                key={entry.id}
                className={`h-8 border ${entry.label === 0 ? "bg-success/20" : "bg-destructive/20"} ${entry.id === id ? "border-primary" : ""}`}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between gap-2 font-mono text-xs">
            <span className="text-success">
              Real · {(100 * realImageCount) / rawImageCount}%
            </span>
            <span className="text-destructive">
              Fake · {(100 * (rawImageCount - realImageCount)) / rawImageCount}%
            </span>
          </div>
        </div>
      </div>
      <div className="mt-6 sm:mt-7">
        <p className="mb-3 font-mono text-xs text-muted-foreground">
          Illustrative source group
        </p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="border border-input px-2 py-1">Wiki path A</span>
          <Link2
            aria-label="Reciprocally paired with"
            role="img"
            className="size-4 text-primary"
          />
          <span className="border border-input px-2 py-1">Wiki path B</span>
          <span className="text-muted-foreground">→ One source group</span>
        </div>
        <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
          <ArrowDown
            aria-hidden
            className="mt-1 size-4 shrink-0 text-primary"
          />
          File variants indexed by either path inherit that group, including{" "}
          {category.name} files. A shared path is an index, not proof that the
          faces depict the same person.
        </p>
      </div>
    </Figure>
  );
}
