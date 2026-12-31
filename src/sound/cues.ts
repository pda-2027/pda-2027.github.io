import type { LiveState } from "../live/protocol.ts";

export type Cue = "start" | "buzz" | "right" | "wrong" | "reveal" | "fanfare" | "tick" | "roll" | "over";

/** What just happened in the show, or nothing worth a sound. */
export function findCue(before: LiveState, after: LiveState): Cue | null {
  if (after.stage === "winners") return before.stage === "winners" ? null : "fanfare";
  if (after.stage === "trivia") return findTriviaCue(before, after);
  return after.stage === "sides" ? findSidesCue(before, after) : null;
}

function findTriviaCue({ trivia: before }: LiveState, { trivia: after }: LiveState): Cue | null {
  if (before.phase === after.phase && before.position === after.position) return null;
  if (after.phase === "buzzed") return "buzz";
  if (after.phase === "finished") return "fanfare";
  if (before.phase === "buzzed") return after.buzz ? "right" : "wrong";
  return after.phase === "revealed" ? "reveal" : "start";
}

function findSidesCue({ sides: before }: LiveState, { sides: after }: LiveState): Cue | null {
  if (before.phase === after.phase && before.round === after.round) return null;
  if (after.phase === "open") return "start";
  if (after.phase === "revealed") return "reveal";
  return after.phase === "finished" ? "fanfare" : null;
}

export interface Beat {
  readonly cue: Cue;
  readonly afterMs: number;
}

const LAST_TICKS = [5, 4, 3, 2, 1];
const ROLL_MS = 1600;

/** The last seconds of a clock: ticks, and a drum roll when something is about to be revealed. */
export function planCountdown(remainingMs: number, ending: "roll" | "over"): readonly Beat[] {
  const ticks = LAST_TICKS.map((second): Beat => ({ cue: "tick", afterMs: remainingMs - second * 1000 }));
  const last: Beat = ending === "roll" ? { cue: "roll", afterMs: remainingMs - ROLL_MS } : { cue: "over", afterMs: remainingMs };
  return [...ticks, last].filter(({ afterMs }) => afterMs >= 0);
}
