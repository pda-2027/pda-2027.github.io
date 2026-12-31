import { describe, expect, test } from "vitest";
import { findCue, planCountdown, type Cue } from "../src/sound/cues.ts";
import { liveState } from "./world/party-world.tsx";

type State = Parameters<typeof findCue>[0];
const BUZZ = { player: "p2", name: "Bruno", team: 2 };
const trivia = (changes: Partial<State["trivia"]>): State => liveState({ stage: "trivia", trivia: changes });
const sides = (changes: Partial<State["sides"]>): State => liveState({ stage: "sides", sides: changes });

describe("the sounds of the show", () => {
  const moments: readonly (readonly [string, State, State, Cue | null])[] = [
    ["a new question", trivia({ phase: "revealed" }), trivia({ phase: "open", position: 1 }), "start"],
    ["someone buzzes", trivia({ phase: "open" }), trivia({ phase: "buzzed", buzz: BUZZ }), "buzz"],
    ["a right answer", trivia({ phase: "buzzed", buzz: BUZZ }), trivia({ phase: "revealed", buzz: BUZZ }), "right"],
    ["a wrong answer", trivia({ phase: "buzzed", buzz: BUZZ }), trivia({ phase: "open" }), "wrong"],
    ["a wrong answer from the last team", trivia({ phase: "buzzed", buzz: BUZZ }), trivia({ phase: "revealed" }), "wrong"],
    ["nobody knew", trivia({ phase: "open" }), trivia({ phase: "revealed" }), "reveal"],
    ["the votes are shown", sides({ phase: "open" }), sides({ phase: "revealed" }), "reveal"],
    ["someone else voted", sides({ phase: "open" }), sides({ phase: "open", votes: 3 }), null],
    ["the game is over", sides({ phase: "revealed" }), sides({ phase: "finished" }), "fanfare"],
    ["the winners", liveState(), liveState({ stage: "winners" }), "fanfare"],
    ["a point while the winners are shown", liveState({ stage: "winners" }), liveState({ stage: "winners", scores: [1, 0, 0] }), null],
    ["the host closes a game", trivia({ phase: "open" }), liveState(), null],
  ];
  test.each(moments)("%s", (_, before, after, cue) => {
    expect(findCue(before, after)).toBe(cue);
  });

  test("a clock ticks in its last five seconds, and a device that arrives late only hears what is left", () => {
    expect(planCountdown(15_000, "roll").map(({ cue, afterMs }) => `${cue} ${afterMs}`)).toEqual(["tick 10000", "tick 11000", "tick 12000", "tick 13000", "tick 14000", "roll 13400"]);
    expect(planCountdown(2500, "over").map(({ cue, afterMs }) => `${cue} ${afterMs}`)).toEqual(["tick 500", "tick 1500", "over 2500"]);
    expect(planCountdown(0, "roll")).toEqual([]);
  });
});
