import type { Dimensions, SourceRect } from "./analysis-contract";

/** Matches centered object-fit: contain, including horizontal or vertical bars. */
export function containImage(source: Dimensions, frame: Dimensions) {
  const scale = Math.min(
    frame.width / source.width,
    frame.height / source.height,
  );
  const width = source.width * scale;
  const height = source.height * scale;
  return {
    scale,
    x: (frame.width - width) / 2,
    y: (frame.height - height) / 2,
    width,
    height,
  };
}

export function mapSourceRect(
  rect: SourceRect,
  image: ReturnType<typeof containImage>,
): SourceRect {
  return {
    x: image.x + rect.x * image.scale,
    y: image.y + rect.y * image.scale,
    width: rect.width * image.scale,
    height: rect.height * image.scale,
  };
}
