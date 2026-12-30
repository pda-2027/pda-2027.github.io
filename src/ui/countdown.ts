import { createSignal, onCleanup, type Accessor } from "solid-js";
import { midnight } from "../config.ts";

export interface CountdownPart {
  readonly value: string;
  readonly unit: string;
}

const DAY = 86_400;

/** Whole seconds until midnight, changing right as each second does. Zero once it is 2027. */
export function createCountdown(): Accessor<number> {
  const [left, setLeft] = createSignal(secondsLeft());
  let timer: ReturnType<typeof setTimeout>;
  const tick = (): void => {
    setLeft(secondsLeft());
    if (left() > 0) timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  };
  tick();
  onCleanup(() => clearTimeout(timer));
  return left;
}

function secondsLeft(): number {
  return Math.max(0, Math.ceil((midnight - Date.now()) / 1000));
}

export function splitCountdown(left: number): CountdownPart[] {
  const parts = [
    describe(Math.floor(left / DAY), "dia", "dias"),
    describe(Math.floor(left / 3600) % 24, "hora", "horas"),
    describe(Math.floor(left / 60) % 60, "minuto", "minutos"),
    describe(left % 60, "segundo", "segundos"),
  ];
  return left < DAY ? parts.slice(1) : parts;
}

function describe(amount: number, one: string, many: string): CountdownPart {
  return { value: String(amount).padStart(2, "0"), unit: amount === 1 ? one : many };
}
