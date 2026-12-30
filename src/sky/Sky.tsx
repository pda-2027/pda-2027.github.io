import { onCleanup, onMount, type JSX } from "solid-js";
import { midnight } from "../config.ts";
import { useParty } from "../party/party.ts";
import { chooseScene } from "./scenes.ts";
import { textToPoints } from "./shape.ts";
import { Swarm } from "./swarm.ts";

const COLORS = ["#ffc94a", "#ffe7ad", "#ffb52e", "#fff6de"] as const;
const PARTICLES = 1200;
// How much of the box the letters usually cover.
const LETTER_COVERAGE = 0.42;
const STEP_MS = 1000 / 60;
const LONGEST_PAUSE_MS = 100;
const FIREWORK_EVERY_MS = 2600;

interface Size {
  readonly width: number;
  readonly height: number;
}

/** The stage bulbs: particles that spell each guest's name and, at midnight, turn 2026 into 2027. */
export function Sky(): JSX.Element {
  const party = useParty();
  const names = (): string[] => party.players().map(({ name }) => name);
  let box!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  onMount(() => {
    const context = canvas.getContext("2d");
    if (context) onCleanup(startSky(box, context, names));
  });
  return <div class="sky" id="sky" aria-hidden="true" ref={box}><canvas ref={canvas} /></div>;
}

/** Runs until the function it returns is called. */
function startSky(box: HTMLElement, context: CanvasRenderingContext2D, names: () => readonly string[]): () => void {
  const prefersStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let size: Size = { width: 0, height: 0 };
  let swarm: Swarm | undefined;
  let scene = "";
  let lastFrame = 0;
  let pending = 0;
  let nextFirework = 0;

  const observer = new ResizeObserver(resize);
  observer.observe(box);
  void document.fonts.ready.then(() => { scene = ""; });
  box.addEventListener("click", ({ offsetX, offsetY }) => {
    if (!prefersStill) swarm?.burst(offsetX - size.width / 2, offsetY - size.height / 2);
  });
  let request = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(request);
    observer.disconnect();
  };

  function resize(): void {
    const { clientWidth: width, clientHeight: height } = box;
    if (!width || (width === size.width && height === size.height)) return;
    size = { width, height };
    const ratio = Math.min(devicePixelRatio, 2);
    Object.assign(context.canvas, { width: width * ratio, height: height * ratio });
    context.setTransform(ratio, 0, 0, ratio, (width * ratio) / 2, (height * ratio) / 2);
    swarm ??= new Swarm(PARTICLES, width, height);
    scene = "";
  }

  function frame(time: number): void {
    request = requestAnimationFrame(frame);
    const isVisible = box.offsetParent !== null;
    if (!swarm || !isVisible) {
      lastFrame = 0;
      return;
    }
    changeScene(swarm);
    advance(swarm, time);
    drawSwarm(context, swarm, size);
  }

  function changeScene(flock: Swarm): void {
    const next = chooseScene(Date.now(), midnight, names());
    if (next === scene) return;
    scene = next;
    flock.aim(textToPoints(splitLines(next, size), size.width, size.height, bulbGap(size)));
  }

  /** Moves at the same speed on every screen, whatever its refresh rate. */
  function advance(flock: Swarm, time: number): void {
    if (prefersStill) return flock.settle();
    if (scene === "2027") launchFireworks(flock, time);
    pending += lastFrame ? Math.min(time - lastFrame, LONGEST_PAUSE_MS) : STEP_MS;
    lastFrame = time;
    for (; pending >= STEP_MS; pending -= STEP_MS) flock.step();
  }

  function launchFireworks(flock: Swarm, time: number): void {
    if (time < nextFirework) return;
    nextFirework = time + FIREWORK_EVERY_MS;
    flock.burst((Math.random() - 0.5) * size.width * 0.7, (Math.random() - 0.5) * size.height * 0.6);
  }
}

/** Far enough apart for the bulbs to be seen one by one, close enough to fill the letters. */
function bulbGap({ width, height }: Size): number {
  return Math.sqrt((width * height * LETTER_COVERAGE) / PARTICLES);
}

/** On a tall box the year goes in two lines, so it fills the screen. */
function splitLines(scene: string, { width, height }: Size): string[] {
  const isTallYear = scene === "2027" && height > width * 0.9;
  return isTallYear ? ["20", "27"] : [scene];
}

function drawSwarm(context: CanvasRenderingContext2D, { particles }: Swarm, { width, height }: Size): void {
  const radius = bulbGap({ width, height }) * 0.44;
  context.clearRect(-width / 2, -height / 2, width, height);
  COLORS.forEach((color, group) => {
    context.fillStyle = color;
    context.beginPath();
    particles.filter((_, index) => index % COLORS.length === group).forEach(({ x, y, scale }) => {
      context.moveTo(x + radius * scale, y);
      context.arc(x, y, radius * scale, 0, Math.PI * 2);
    });
    context.fill();
  });
}
