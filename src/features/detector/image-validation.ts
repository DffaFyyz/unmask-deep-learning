import type { Dimensions } from "./analysis-contract";

export const imageAccept =
  "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
export const maxImageBytes = 10_000_000;

export type PreparedImage = {
  url: string;
  dimensions: Dimensions;
};

const ascii = (bytes: Uint8Array, start: number, count: number) =>
  String.fromCharCode(...bytes.subarray(start, start + count));

export function detectImageType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) {
    return "image/png";
  }
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    return "image/webp";
  }
  return null;
}

function isAnimated(buffer: ArrayBuffer, type: "image/png" | "image/webp") {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const isWebP = type === "image/webp";
  let offset = isWebP ? 12 : 8;
  while (offset + 8 <= bytes.length) {
    const chunk = ascii(bytes, offset + (isWebP ? 0 : 4), 4);
    if (chunk === (isWebP ? "ANIM" : "acTL")) return true;
    const size = view.getUint32(offset + (isWebP ? 4 : 0), isWebP);
    offset += isWebP ? 8 + size + (size % 2) : 12 + size;
  }
  return false;
}

export async function validateImage(file: File) {
  if (file.size === 0)
    throw new Error("This file is empty. Choose another image.");
  if (file.size > maxImageBytes) {
    throw new Error("This file exceeds 10 MB. Choose a smaller image.");
  }

  const declared = file.type === "image/jpg" ? "image/jpeg" : file.type;
  const type = detectImageType(
    new Uint8Array(await file.slice(0, 12).arrayBuffer()),
  );
  if (
    !type ||
    (declared && declared !== "application/octet-stream" && declared !== type)
  ) {
    throw new Error("Choose a valid JPEG, PNG, or WebP image.");
  }
  if (type !== "image/jpeg" && isAnimated(await file.arrayBuffer(), type)) {
    throw new Error(
      "Choose a still image. Animated PNG and WebP files are not supported.",
    );
  }
  return type;
}

export async function prepareUpload(
  file: File,
  signal: AbortSignal,
): Promise<PreparedImage> {
  const type = await validateImage(file);
  signal.throwIfAborted();
  const url = URL.createObjectURL(file.slice(0, file.size, type));
  const revoke = () => URL.revokeObjectURL(url);
  const image = new Image();
  const abort = () => {
    image.removeAttribute("src");
    revoke();
  };
  signal.addEventListener("abort", abort, { once: true });
  try {
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error();
    return {
      url,
      dimensions: { width: image.naturalWidth, height: image.naturalHeight },
    };
  } catch {
    revoke();
    signal.throwIfAborted();
    throw new Error(
      "This image could not be decoded. Try exporting it again or choose another file.",
    );
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
