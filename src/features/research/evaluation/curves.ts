export type Point = { x: number; y: number };
export type CurveKind = "roc" | "pr";

export function decodeCurve(
  encoded: string,
  kind: CurveKind,
  positives: number,
  negatives: number,
) {
  const bytes = atob(encoded);
  const points: Point[] = [];
  let offset = 0;
  let fp = 0;
  let tp = 0;

  // Each nonnegative count increment is encoded in 7-bit groups, least significant first.
  function readDelta() {
    let value = 0;
    let shift = 0;
    while (offset < bytes.length) {
      const byte = bytes.charCodeAt(offset++);
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
      shift += 7;
    }
    throw new Error("Incomplete evaluation curve data");
  }

  while (offset < bytes.length) {
    fp += readDelta();
    tp += readDelta();
    points.push(
      kind === "roc"
        ? { x: fp / negatives, y: tp / positives }
        : { x: tp / positives, y: fp + tp === 0 ? 1 : tp / (fp + tp) },
    );
  }
  return kind === "roc" ? points : points.reverse();
}
