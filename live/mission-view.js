const VISIBLE_MS = 20_000;

/** The mission open on this phone. It hides itself, so a phone left on the table gives nothing away. */
export class MissionView {
  #onHide;
  #timer;
  current = null;

  constructor(onHide) {
    this.#onHide = onHide;
  }

  show(mission) {
    this.clear();
    this.current = mission;
    this.#timer = setTimeout(() => this.hide(), visibleTime(mission));
  }

  hide() {
    this.clear();
    this.#onHide();
  }

  clear() {
    clearTimeout(this.#timer);
    this.current = null;
  }
}

function visibleTime({ status, until }) {
  const untilNextHour = until - Date.now();
  const isClockFast = untilNextHour <= 0;
  if (isClockFast) return VISIBLE_MS;
  return status === "active" ? Math.min(VISIBLE_MS, untilNextHour) : untilNextHour;
}
