import cropImage from "./assets/portrait-crop.webp";
import sourceImage from "./assets/portrait.webp";

type Rect = readonly [x: number, y: number, width: number, height: number];

export const portraitDemo = {
  sourceImage,
  cropImage,
  sourceSize: 320,
  inputSize: 224,
  face: [114.53, 63.81, 89.2, 112] satisfies Rect,
  crop: [75, 36, 168, 168] satisfies Rect,
  credit: "Photo: NASA",
  sourceUrl: "https://flic.kr/p/r9qvLn",
};

export function portraitRect([x, y, width, height]: Rect) {
  const percent = (px: number) => `${(px / portraitDemo.sourceSize) * 100}%`;
  return {
    left: percent(x),
    top: percent(y),
    width: percent(width),
    height: percent(height),
  };
}
