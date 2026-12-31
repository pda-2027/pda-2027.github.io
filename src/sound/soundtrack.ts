import { createEffect, createMemo, on, onCleanup, untrack, type Accessor } from "solid-js";
import { unwrap } from "solid-js/store";
import type { Live } from "../live/live.ts";
import type { LiveState } from "../live/protocol.ts";
import { findCue, planCountdown, type Beat } from "./cues.ts";
import type { Sound } from "./sound.ts";

const LAST_SECONDS = 10;

/** Plays the show: what happens in the games, the last seconds of every clock, and midnight. */
export function playSoundtrack(live: Live, secondsLeft: Accessor<number>, sound: Sound): void {
  followGames(live, sound);
  followClocks(live, sound);
  followMidnight(secondsLeft, sound);
}

function followGames(live: Live, sound: Sound): void {
  const signature = createMemo(() => {
    const state = live.state();
    return state ? [state.stage, state.trivia.phase, state.trivia.position, state.sides.phase, state.sides.round].join() : "";
  });
  let before: LiveState | null = null;
  createEffect(on(signature, () => {
    const state = live.state();
    const after = state ? structuredClone(unwrap(state)) : null;
    // A device that has just connected missed nothing: the show was already there.
    const cue = before && after ? findCue(before, after) : null;
    if (cue) sound.play(cue);
    before = after;
  }));
}

function followClocks(live: Live, sound: Sound): void {
  // Other people's votes arrive as news too, and must not start the clock again.
  const round = createMemo(() => (live.state()?.sides.phase === "open" ? live.state()?.sides.round : undefined));
  createEffect(on(round, (current) => {
    if (current !== undefined) schedule(planCountdown(untrack(() => live.state()?.sides.remainingMs ?? 0), "roll"), sound);
  }));
  const run = createMemo(() => live.state()?.clock.endsAt ?? null);
  createEffect(on(run, (endsAt) => {
    if (endsAt !== null) schedule(planCountdown(untrack(() => live.state()?.clock.remainingMs ?? 0), "over"), sound);
  }));
}

function followMidnight(secondsLeft: Accessor<number>, sound: Sound): void {
  createEffect(on(secondsLeft, (left) => {
    if (left > 0 && left <= LAST_SECONDS) sound.play("tick");
    if (left === 0) sound.play("fanfare");
  }, { defer: true }));
}

/** Forgets the beats that are left when the clock stops or starts again. */
function schedule(beats: readonly Beat[], sound: Sound): void {
  const timers = beats.map(({ cue, afterMs }) => setTimeout(() => sound.play(cue), afterMs));
  onCleanup(() => timers.forEach(clearTimeout));
}
