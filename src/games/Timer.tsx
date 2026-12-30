import { createEffect, createSignal, on, onCleanup, Show, type JSX } from "solid-js";
import { Connecting } from "../live/Connecting.tsx";
import { useLive } from "../live/live.ts";
import type { ClockState } from "../live/protocol.ts";

const LENGTH_MS = 30_000;
const TICK_MS = 100;

type Phase = "idle" | "running" | "over";
type Hints = Readonly<Record<Phase, string>>;

const HINT: Hints = { idle: "Toca para começar", running: "Toca para parar", over: "Toca para repetir" };
const GUEST_HINT: Hints = { idle: "À espera do admin", running: "Vai, vai, vai!", over: "Acabou o tempo" };

/** The 30-second clock for the words game: one for everybody when there is a live server, or just for this phone. */
export function Timer(): JSX.Element {
  const live = useLive();
  const shared = (): ClockState | null => {
    const state = live.state();
    return state && (state.host || state.stage === "words") ? state.clock : null;
  };
  const alone = (): JSX.Element => <Show when={live.heldGame()} fallback={<OwnTimer />}><Connecting /></Show>;
  return <Show when={shared()} fallback={alone()}>{(clock) => <SharedTimer clock={clock()} isHost={live.state()?.host ?? false} />}</Show>;
}

function OwnTimer(): JSX.Element {
  const clock = createClock();
  const press = (): void => (clock.phase() === "running" ? clock.stop() : clock.run(LENGTH_MS));
  return <Face phase={clock.phase()} left={clock.left()} hints={HINT} onPress={press} />;
}

/** The host's tap runs it on every phone. */
function SharedTimer(props: { readonly clock: ClockState; readonly isHost: boolean }): JSX.Element {
  const live = useLive();
  const clock = createClock();
  createEffect(on(() => [props.clock.endsAt, props.clock.remainingMs] as const, ([endsAt, remainingMs]) => {
    if (endsAt === null) clock.stop();
    else clock.run(remainingMs);
  }));
  const press = (): boolean => live.send({ type: "clock", on: clock.phase() !== "running" });
  return <Face phase={clock.phase()} left={clock.left()} hints={props.isHost ? HINT : GUEST_HINT} onPress={props.isHost ? press : undefined} />;
}

interface Clock {
  phase(): Phase;
  left(): number;
  run(ms: number): void;
  stop(): void;
}

function createClock(): Clock {
  const [phase, setPhase] = createSignal<Phase>("idle");
  const [left, setLeft] = createSignal(LENGTH_MS);
  let endsAt = 0;
  let ticking: ReturnType<typeof setInterval> | undefined;
  onCleanup(() => clearInterval(ticking));

  const tick = (): void => {
    setLeft(Math.max(0, endsAt - Date.now()));
    if (left() > 0) return;
    clearInterval(ticking);
    if (phase() === "running") navigator.vibrate?.([200, 100, 200]);
    setPhase("over");
  };
  return {
    phase, left,
    run: (ms) => {
      clearInterval(ticking);
      endsAt = Date.now() + ms;
      if (ms > 0) setPhase("running");
      ticking = setInterval(tick, TICK_MS);
      tick();
    },
    stop: () => {
      clearInterval(ticking);
      setLeft(LENGTH_MS);
      setPhase("idle");
    },
  };
}

interface FaceProps {
  readonly phase: Phase;
  readonly left: number;
  readonly hints: Hints;
  /** Nothing for those who can only watch. */
  readonly onPress: (() => void) | undefined;
}

function Face(props: FaceProps): JSX.Element {
  const isOver = (): boolean => props.phase === "over";
  return (
    <div class="clock">
      <button type="button" class="buzzer timer" data-phase={props.phase} style={{ "--left": String(props.left / LENGTH_MS) }}
        disabled={!props.onPress} onClick={() => props.onPress?.()}>
        <span class="timer-number">{isOver() ? "Tempo!" : Math.ceil(props.left / 1000)}</span>
        <small>{props.hints[props.phase]}</small>
      </button>
      <p class="sr" role="status">{isOver() ? "Tempo!" : ""}</p>
    </div>
  );
}
