import { createSignal, onCleanup, type Accessor } from "solid-js";
import type { Mission } from "./protocol.ts";

const VISIBLE_MS = 20_000;

interface MissionView {
  readonly current: Accessor<Mission | null>;
  show(mission: Mission): void;
  hide(): void;
}

/** The mission open on this phone. It hides itself, so a phone left on the table gives nothing away. */
export function createMissionView(): MissionView {
  const [current, setCurrent] = createSignal<Mission | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hide = (): void => {
    clearTimeout(timer);
    setCurrent(null);
  };
  const show = (mission: Mission): void => {
    clearTimeout(timer);
    setCurrent(mission);
    timer = setTimeout(hide, visibleTime(mission, Date.now()));
  };
  onCleanup(hide);
  return { current, show, hide };
}

export function visibleTime({ status, until }: Mission, now: number): number {
  const untilNextHour = until - now;
  const isClockFast = untilNextHour <= 0;
  if (isClockFast) return VISIBLE_MS;
  return status === "active" ? Math.min(VISIBLE_MS, untilNextHour) : untilNextHour;
}
