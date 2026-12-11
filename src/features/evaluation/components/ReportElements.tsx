import type { ReactNode } from "react";
import { TechnicalNote } from "@/features/methodology/components/JournalElements";
import { chapterNumber } from "@/features/methodology/chapters";
import { sections } from "../report";

export function ReportSection({
  index,
  children,
  sources,
}: {
  index: number;
  children: ReactNode;
  sources: readonly string[];
}) {
  const { id, label, heading } = sections[index];
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className="journal-chapter evaluation-section"
    >
      <header className="journal-chapter-header">
        <p className="evaluation-section-label">
          <span>{chapterNumber(index)}</span> {label}
        </p>
        <h2 id={`${id}-title`}>{heading}</h2>
      </header>
      <div className="journal-chapter-body evaluation-body">{children}</div>
      <TechnicalNote title="Research sources" variant="sources">
        <ul className="space-y-2">
          {sources.map((source) => (
            <li key={source}>{source}</li>
          ))}
        </ul>
      </TechnicalNote>
    </section>
  );
}

export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { id: T; label: string }[];
}) {
  return (
    <label className="evaluation-select">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => {
          const option = options.find(({ id }) => id === event.target.value);
          if (option) onChange(option.id);
        }}
      >
        {options.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DataTable({
  caption,
  headers,
  rows,
  wide = false,
}: {
  caption: string;
  headers: readonly string[];
  rows: readonly (readonly ReactNode[])[];
  wide?: boolean;
}) {
  return (
    <div
      className={wide ? "overflow-x-auto" : undefined}
      tabIndex={wide ? 0 : undefined}
      role={wide ? "region" : undefined}
      aria-label={wide ? caption : undefined}
    >
      <table
        className={`journal-table evaluation-table${wide ? " evaluation-table-wide" : ""}`}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells], index) => (
            <tr key={index}>
              <th scope="row">{name}</th>
              {cells.map((cell, column) => (
                <td key={column}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
