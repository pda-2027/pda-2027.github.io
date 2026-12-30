import type { Point } from "./swarm.ts";

const FONT = "\"Figtree\", system-ui, sans-serif";
const OPAQUE = 128;
const LINE_HEIGHT = 0.82;

/** The points, centred on zero and `gap` apart, that draw some lines of text inside a width and height. */
export function textToPoints(lines: readonly string[], width: number, height: number, gap: number): Point[] {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return [];
  const size = fitFont(context, lines, width, height);
  context.font = `800 ${size}px ${FONT}`;
  context.textAlign = "center";
  const capHeight = context.measureText("H").actualBoundingBoxAscent;
  lines.forEach((line, index) => {
    const middle = height / 2 + (index - (lines.length - 1) / 2) * size * LINE_HEIGHT;
    context.fillText(line, width / 2, middle + capHeight / 2);
  });
  return shuffle(readPoints(context.getImageData(0, 0, width, height), gap));
}

function fitFont(context: CanvasRenderingContext2D, lines: readonly string[], width: number, height: number): number {
  context.font = `800 100px ${FONT}`;
  const widthAt100 = Math.max(...lines.map((line) => context.measureText(line).width)) || 100;
  return Math.min((width * 98) / widthAt100, height / (lines.length * LINE_HEIGHT + 0.1));
}

function readPoints({ data, width, height }: ImageData, gap: number): Point[] {
  const points: Point[] = [];
  for (let y = 0; y < height; y += gap) {
    for (let x = 0; x < width; x += gap) {
      const alpha = data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] ?? 0;
      if (alpha > OPAQUE) points.push({ x: x - width / 2, y: y - height / 2 });
    }
  }
  return points;
}

/** Mixed order, so particles cross the whole word when it changes. */
function shuffle(points: readonly Point[]): Point[] {
  return points
    .map((point) => ({ point, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ point }) => point);
}
