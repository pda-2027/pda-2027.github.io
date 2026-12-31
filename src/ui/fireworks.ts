const COLORS = ["#ffc94a", "#ffe7ad", "#ff8ac4", "#e3222f"] as const;
const GRAVITY = 0.07;
const DRAG = 0.975;
const FADE = 0.014;
const SPARK_SIZE = 2.6;
/** The width of a phone. On a TV everything grows with the screen. */
const PHONE_WIDTH = 430;

interface Spark {
  readonly x: number;
  readonly y: number;
  readonly speedX: number;
  readonly speedY: number;
  readonly life: number;
  readonly color: string;
}

let canvas: HTMLCanvasElement | undefined;
let sparks: Spark[] = [];

export function useFireworksCanvas(element: HTMLCanvasElement): void {
  canvas = element;
}

export function burst(count: number): void {
  const context = canvas?.getContext("2d");
  if (!context || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  Object.assign(context.canvas, { width: innerWidth, height: innerHeight });
  const x = innerWidth * (0.25 + Math.random() * 0.5);
  const y = innerHeight * (0.25 + Math.random() * 0.2);
  const isRunning = sparks.length > 0;
  sparks = [...sparks, ...Array.from({ length: count }, (_, index) => createSpark(x, y, index))];
  if (!isRunning) requestAnimationFrame(() => drawFrame(context));
}

function createSpark(x: number, y: number, index: number): Spark {
  const angle = Math.random() * Math.PI * 2;
  const speed = (2 + Math.random() * 7) * measureScreen();
  const color = COLORS[index % COLORS.length] ?? COLORS[0];
  return { x, y, speedX: Math.cos(angle) * speed, speedY: Math.sin(angle) * speed, life: 1, color };
}

function measureScreen(): number {
  return Math.max(1, Math.min(innerWidth, innerHeight) / PHONE_WIDTH);
}

function drawFrame(context: CanvasRenderingContext2D): void {
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  sparks = sparks.map(moveSpark).filter(({ life }) => life > 0);
  sparks.forEach(({ x, y, life, color }) => {
    context.globalAlpha = life;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, SPARK_SIZE * measureScreen(), 0, 7);
    context.fill();
  });
  context.globalAlpha = 1;
  if (sparks.length > 0) requestAnimationFrame(() => drawFrame(context));
}

function moveSpark(spark: Spark): Spark {
  const { x, y, speedX, speedY, life } = spark;
  return { ...spark, x: x + speedX, y: y + speedY, speedX: speedX * DRAG, speedY: speedY * DRAG + GRAVITY, life: life - FADE };
}
