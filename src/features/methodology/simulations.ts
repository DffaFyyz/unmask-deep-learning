// Teaching examples only. IDs, placements and relationships are illustrative.
export const duplicateScenarios = {
  exact: {
    label: "Exact copies",
    sameBytes: true,
    appearance: "Same",
    result: "An identical file has the same SHA-256 and perceptual hash.",
  },
  similar: {
    label: "Recompressed photo",
    sameBytes: false,
    appearance: "Similar",
    result:
      "Recompression changes the bytes. A perceptual hash may still be close enough to flag the pair for review.",
  },
  unrelated: {
    label: "Unrelated photos",
    sameBytes: false,
    appearance: "Different",
    result:
      "These example images look different. Perceptual hashes are usually farther apart, but accidental matches are possible.",
  },
} as const;

export const groups = ["A", "B", "C"] as const;
type Group = (typeof groups)[number];
export const groupLinks = [
  ["A", "B"],
  ["B", "C"],
] as const;

export function connectedGroups(
  confirmedLinks: readonly (readonly [Group, Group])[],
) {
  const parents: Record<Group, Group> = { A: "A", B: "B", C: "C" };
  function root(group: Group): Group {
    return parents[group] === group ? group : root(parents[group]);
  }
  for (const [a, b] of confirmedLinks) parents[root(b)] = root(a);
  return groups.reduce<Group[][]>((components, group) => {
    const component = components.find(
      ([member]) => root(member) === root(group),
    );
    if (component) component.push(group);
    else components.push([group]);
    return components;
  }, []);
}

export const demoPartitions = ["Train", "Validation", "Test"] as const;
type Partition = (typeof demoPartitions)[number];
export type SplitMode = "image" | "group";

const splitImages = [
  { id: "A1", group: "A", image: "Train", groupSplit: "Train" },
  { id: "A2", group: "A", image: "Validation", groupSplit: "Train" },
  { id: "B1", group: "B", image: "Train", groupSplit: "Validation" },
  { id: "B2", group: "B", image: "Test", groupSplit: "Validation" },
  { id: "C1", group: "C", image: "Test", groupSplit: "Test" },
  { id: "C2", group: "C", image: "Validation", groupSplit: "Test" },
] as const satisfies readonly {
  id: string;
  group: Group;
  image: Partition;
  groupSplit: Partition;
}[];

export function simulateSplit(mode: SplitMode) {
  const images = splitImages.map(({ id, group, image, groupSplit }) => ({
    id,
    group,
    partition: mode === "group" ? groupSplit : image,
  }));
  const crossing = groups.filter(
    (group) =>
      new Set(
        images
          .filter((image) => image.group === group)
          .map((image) => image.partition),
      ).size > 1,
  );
  return { images, crossing };
}

export const faceStages = [
  "Decode",
  "Detect",
  "Frame crop",
  "Resize",
  "Normalize",
] as const;

export function moveFaceStage(index: number, direction: -1 | 1) {
  return Math.max(0, Math.min(faceStages.length - 1, index + direction));
}
