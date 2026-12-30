// O relógio de 30 segundos das Palavras. Conta neste telemóvel, sem servidor.
import { el } from "../shared/dom.js";

const LENGTH_MS = 30_000;
const TICK_MS = 100;
const HINT = { idle: "Toca para começar", running: "Toca para parar", over: "Toca para repetir" };

export function createTimer() {
  const number = el("span", { className: "timer-number" });
  const hint = el("small");
  const news = el("p", { className: "sr", role: "status" });
  const face = el("button", { type: "button", className: "buzzer timer", onclick: press }, number, hint);
  let endsAt = 0;
  let ticking;
  show("idle", LENGTH_MS);
  return el("div", { className: "clock" }, face, news);

  function press() {
    clearInterval(ticking);
    if (face.dataset.phase === "running") return show("idle", LENGTH_MS);
    endsAt = Date.now() + LENGTH_MS;
    ticking = setInterval(tick, TICK_MS);
    show("running", LENGTH_MS);
  }

  function tick() {
    const left = endsAt - Date.now();
    if (left > 0) return show("running", left);
    clearInterval(ticking);
    navigator.vibrate?.([200, 100, 200]);
    show("over", 0);
  }

  function show(phase, left) {
    face.dataset.phase = phase;
    face.style.setProperty("--left", String(left / LENGTH_MS));
    number.textContent = phase === "over" ? "Tempo!" : String(Math.ceil(left / 1000));
    hint.textContent = HINT[phase];
    news.textContent = phase === "over" ? "Tempo!" : "";
  }
}
