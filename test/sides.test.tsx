import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { SidesPhase, SidesResult, SidesState } from "../src/live/protocol.ts";
import { findLosers, judge, percentOf } from "../src/live/sides-result.ts";
import { click, closeApp, connect, createWorld, find, get, liveState, openApp } from "./world/party-world.tsx";

const NAMES = ["Ana", "Bruno", "Carla", "Duarte", "Eva", "Gil"];
const QUESTION = { question: "Sexo no banho", left: "Incrível", right: "Sobrevalorizado", total: 10, isIn: true, remainingMs: 15_000 } as const;
const RESULT: SidesResult = { left: ["Ana"], right: ["Bruno", "Carla"], missing: ["Eva"] };

function sidesIn(phase: SidesPhase, isHost = false, changes: Partial<SidesState> = {}): ReturnType<typeof liveState> {
  return liveState({ host: isHost, stage: phase === "idle" ? null : "sides", sides: { ...QUESTION, phase, result: phase === "revealed" ? RESULT : null, ...changes } });
}

describe("who pays", () => {
  const result = fc.array(fc.constantFrom("left", "right", "missing"), { minLength: NAMES.length, maxLength: NAMES.length })
    .map((places) => ({
      left: NAMES.filter((_, index) => places[index] === "left"),
      right: NAMES.filter((_, index) => places[index] === "right"),
      missing: NAMES.filter((_, index) => places[index] === "missing"),
    }));

  test("never the bigger side, never an empty one, and both on a draw", () => {
    fc.assert(fc.property(result, (one) => {
      const losers = findLosers(one);
      losers.forEach((side) => {
        const other = side === "left" ? "right" : "left";
        expect(one[side].length).toBeGreaterThan(0);
        expect(one[side].length).toBeLessThanOrEqual(one[other].length);
      });
      const isDraw = one.left.length === one.right.length && one.left.length > 0;
      expect(losers.length === 2).toBe(isDraw);
    }));
  });

  test("the percentages always add up to 100 once someone votes", () => {
    fc.assert(fc.property(result, (one) => {
      const votes = one.left.length + one.right.length;
      expect(percentOf("left", one) + percentOf("right", one)).toBe(votes === 0 ? 0 : 100);
    }));
  });

  test("whoever did not vote pays, unless they were not there", () => {
    const { sides } = sidesIn("revealed");
    expect(judge({ ...sides, mine: null, isIn: true }, RESULT)).toBe("pays");
    expect(judge({ ...sides, mine: null, isIn: false }, RESULT)).toBe("out");
    expect(judge({ ...sides, mine: "left" }, RESULT)).toBe("pays");
    expect(judge({ ...sides, mine: "right" }, RESULT)).toBe("safe");
  });
});

describe("De Que Lado Estás?, on the phone", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-31T21:00:00Z") }));
  afterEach(() => { closeApp(); vi.useRealTimers(); });

  test("a new game brings everyone to it, wherever they are, and a tap votes", async () => {
    await openApp(createWorld(), { tab: "wall" });
    const socket = connect(sidesIn("idle"));
    socket.say(sidesIn("open", false, { round: 3 }));
    expect(document.body.dataset.tab).toBe("games");
    expect(document.body.dataset.stage).toBe("sides");
    click("#side-right");
    expect(socket.sentOf("vote")).toEqual([{ type: "vote", side: "right", round: 3 }]);
  });

  test("the bar does not start again when others vote, and catches up on a phone that arrives late", async () => {
    await openApp(createWorld());
    const socket = connect(sidesIn("open", false, { remainingMs: 9000 }));
    const bar = get(".bar i");
    expect(bar.style.animationDelay).toBe("-6000ms");
    socket.say(sidesIn("open", false, { remainingMs: 4000, votes: 2 }));
    expect(get(".bar i")).toBe(bar);
    expect(bar.style.animationDelay).toBe("-6000ms");
    expect(get(".outcome").textContent).toContain("2 pessoas já votaram");
  });

  test("the reveal shows the percentages, the names and what happens to me", async () => {
    await openApp(createWorld());
    connect(sidesIn("open"));
    expect(get("#sidesPlay").textContent).not.toContain("%");
    connect(sidesIn("revealed", false, { mine: "left" }));
    expect(get("#side-left").textContent).toBe("33%IncrívelAna");
    expect(get("#side-right").textContent).toBe("67%SobrevalorizadoBruno, Carla");
    expect(get(".verdict").textContent).toBe("Paga!");
    expect(get(".outcome").textContent).toContain("Paga por não votar: Eva");
    expect((get("#side-left") as HTMLButtonElement).disabled).toBe(true);
  });

  test("only the host runs the game, and the host votes too", async () => {
    await openApp(createWorld(), { host: true });
    const buttons = (): string[] => [...document.querySelectorAll("#sidesPlay button")].map(({ id }) => id);
    connect(sidesIn("idle", true));
    expect(buttons()).toEqual(["sidesStart"]);
    connect(sidesIn("open", true));
    expect(buttons()).toEqual(["sidesStop", "side-left", "side-right"]);
    connect(sidesIn("revealed", true));
    expect(buttons()).toEqual(["sidesStop", "sidesNext", "side-left", "side-right"]);
    connect(sidesIn("revealed", false));
    expect(find("#sidesNext")).toBeNull();
    expect(find("#sidesStop")).toBeNull();
  });
});
