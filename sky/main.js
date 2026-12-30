// As lâmpadas do palco: partículas que escrevem o nome de cada pessoa e, à meia-noite, passam de 2026 a 2027.
// Não precisa de servidor. Se falhar, a página fica igual ao que era.
import { chooseScene, isFinalCountdown } from "./scenes.js";
import { textToPoints } from "./shape.js";
import { Swarm } from "./swarm.js";

const COLORS = ["#ffc94a", "#ffe7ad", "#ffb52e", "#fff6de"];
const PARTICLES = 1200;
// How much of the box the letters usually cover.
const LETTER_COVERAGE = 0.42;
const STEP_MS = 1000 / 60;
const LONGEST_PAUSE_MS = 100;
const FIREWORK_EVERY_MS = 2600;

const box = document.querySelector("#sky");
const context = box?.querySelector("canvas").getContext("2d");
if (context) startSky(box, context);

function startSky(box, context) {
  const midnight = new Date(window.PDA_CONFIG.midnight).getTime();
  const prefersStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let size = { width: 0, height: 0 };
  let swarm = null;
  let scene = "";
  let lastFrame = 0;
  let pending = 0;
  let nextFirework = 0;

  new ResizeObserver(resize).observe(box);
  document.fonts.ready.then(() => { scene = ""; });
  box.addEventListener("click", ({ offsetX, offsetY }) => {
    if (!prefersStill) swarm?.burst(offsetX - size.width / 2, offsetY - size.height / 2);
  });
  setInterval(showCountdownToEveryone, 500);
  requestAnimationFrame(frame);

  function resize() {
    const { clientWidth: width, clientHeight: height } = box;
    if (!width || (width === size.width && height === size.height)) return;
    size = { width, height };
    const ratio = Math.min(devicePixelRatio, 2);
    Object.assign(context.canvas, { width: width * ratio, height: height * ratio });
    context.setTransform(ratio, 0, 0, ratio, width * ratio / 2, height * ratio / 2);
    swarm ??= new Swarm(PARTICLES, width, height);
    scene = "";
  }

  function frame(time) {
    requestAnimationFrame(frame);
    const isVisible = swarm && box.offsetParent !== null;
    if (!isVisible) {
      lastFrame = 0;
      return;
    }
    changeScene();
    advance(time);
    drawSwarm(context, swarm, size);
  }

  function changeScene() {
    const next = chooseScene(Date.now(), midnight, guestNames());
    if (next === scene) return;
    scene = next;
    swarm.aim(textToPoints(splitLines(next, size), size.width, size.height, bulbGap(size)));
  }

  /** Moves at the same speed on every screen, whatever its refresh rate. */
  function advance(time) {
    if (prefersStill) return swarm.settle();
    if (scene === "2027") launchFireworks(time);
    pending += lastFrame ? Math.min(time - lastFrame, LONGEST_PAUSE_MS) : STEP_MS;
    lastFrame = time;
    for (; pending >= STEP_MS; pending -= STEP_MS) swarm.step();
  }

  function launchFireworks(time) {
    if (time < nextFirework) return;
    nextFirework = time + FIREWORK_EVERY_MS;
    swarm.burst((Math.random() - 0.5) * size.width * 0.7, (Math.random() - 0.5) * size.height * 0.6);
  }

  /** In the last ten seconds, brings everyone back to the countdown, once. */
  function showCountdownToEveryone() {
    if (box.dataset.called || !isFinalCountdown(Date.now(), midnight)) return;
    box.dataset.called = "true";
    document.querySelector("#t-festa").click();
  }
}

/** Far enough apart for the bulbs to be seen one by one, close enough to fill the letters. */
function bulbGap({ width, height }) {
  return Math.sqrt((width * height * LETTER_COVERAGE) / PARTICLES);
}

/** On a tall box the year goes in two lines, so it fills the screen. */
function splitLines(scene, { width, height }) {
  const isTallYear = scene === "2027" && height > width * 0.9;
  return isTallYear ? ["20", "27"] : [scene];
}

function guestNames() {
  return (window.PDA_STATE?.players ?? []).map(({ name }) => name);
}

function drawSwarm(context, { particles }, { width, height }) {
  const radius = bulbGap({ width, height }) * 0.44;
  context.clearRect(-width / 2, -height / 2, width, height);
  COLORS.forEach((color, group) => {
    context.fillStyle = color;
    context.beginPath();
    for (let index = group; index < particles.length; index += COLORS.length) {
      const { x, y, scale } = particles[index];
      context.moveTo(x + radius * scale, y);
      context.arc(x, y, radius * scale, 0, Math.PI * 2);
    }
    context.fill();
  });
}
