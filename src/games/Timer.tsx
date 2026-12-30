import { createSignal, onCleanup, type JSX } from "solid-js";

const LENGTH_MS = 30_000;
const TICK_MS = 100;
const HINT = { idle: "Toca para começar", running: "Toca para parar", over: "Toca para repetir" } as const;

/** The 30-second clock for the words game. It counts on this phone, without a server. */
export function Timer(): JSX.Element {
  const [phase, setPhase] = createSignal<keyof typeof HINT>("idle");
  const [left, setLeft] = createSignal(LENGTH_MS);
  let endsAt = 0;
  let ticking: ReturnType<typeof setInterval> | undefined;
  onCleanup(() => clearInterval(ticking));

  const press = (): void => {
    clearInterval(ticking);
    setLeft(LENGTH_MS);
    if (phase() === "running") return void setPhase("idle");
    endsAt = Date.now() + LENGTH_MS;
    ticking = setInterval(tick, TICK_MS);
    setPhase("running");
  };
  const tick = (): void => {
    setLeft(Math.max(0, endsAt - Date.now()));
    if (left() > 0) return;
    clearInterval(ticking);
    navigator.vibrate?.([200, 100, 200]);
    setPhase("over");
  };
  const isOver = (): boolean => phase() === "over";

  return (
    <div class="clock">
      <button type="button" class="buzzer timer" data-phase={phase()} style={{ "--left": String(left() / LENGTH_MS) }} onClick={press}>
        <span class="timer-number">{isOver() ? "Tempo!" : Math.ceil(left() / 1000)}</span>
        <small>{HINT[phase()]}</small>
      </button>
      <p class="sr" role="status">{isOver() ? "Tempo!" : ""}</p>
    </div>
  );
}
