export const chapters = [
  {
    id: "research-overview",
    label: "Research overview",
    heading: "From data to prediction.",
  },
  {
    id: "dataset-exploration",
    label: "Dataset exploration",
    heading: "It starts with data.",
  },
  {
    id: "data-integrity",
    label: "Data integrity",
    heading: "Not every image is independent.",
  },
  {
    id: "dataset-splitting",
    label: "Dataset splitting",
    heading: "Keeping the boundaries clean.",
  },
  {
    id: "face-preprocessing",
    label: "Face preprocessing",
    heading: "Teaching the model where to look.",
  },
  {
    id: "model-architectures",
    label: "Model architectures",
    heading: "Three ways of seeing.",
  },
  {
    id: "training-strategy",
    label: "Training strategy",
    heading: "Learn selectively, not from scratch.",
  },
  {
    id: "experimental-design",
    label: "Experimental design",
    heading: "Built through experimentation.",
  },
] as const;

export function chapterNumber(index: number) {
  return String(index + 1).padStart(2, "0");
}
