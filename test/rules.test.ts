import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { hasEnoughPeople, sortByRole, suggestMafia } from "../src/games/mafia-rules.ts";
import { visibleTime } from "../src/live/mission-view.ts";
import { readPlan } from "../src/pages/plan.ts";
import { findLeaders } from "../src/party/teams.ts";
import type { CastMember, Role } from "../src/party/types.ts";
import { chooseScene } from "../src/sky/scenes.ts";
import { splitCountdown } from "../src/ui/countdown.ts";

const scores = fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 2, maxLength: 6 });
const HOUR = 3_600_000;

async function holds<T>(values: fc.Arbitrary<T>, rule: (value: T) => boolean): Promise<void> {
  await fc.assert(fc.property(values, rule), { numRuns: 1000 });
}

describe("who is in the lead", () => {
  test("every team with the best score, and only those", () => holds(scores, (points) => {
    const best = Math.max(...points);
    const leaders = findLeaders(points);
    return best === 0 ? leaders.length === 0 : points.every((value, index) => leaders.includes(index + 1) === (value === best));
  }));
});

describe("Máfia", () => {
  test("the suggested mafia always fits, from five people up", () =>
    holds(fc.integer({ min: 5, max: 60 }), (people) => hasEnoughPeople(people, suggestMafia(people))));

  const member = fc.record<CastMember>({ id: fc.uuid(), role: fc.constantFrom<Role>("mafia", "anjo", "detetive", "soldadinho"), seen: fc.boolean() });
  test("the narrator's list has everyone once", () =>
    holds(fc.array(member), (cast) => new Set([...sortByRole(cast), ...cast]).size === cast.length && sortByRole(cast).length === cast.length));
});

describe("a mission on screen", () => {
  const mission = fc.record({ until: fc.integer({ min: -HOUR, max: HOUR }), status: fc.constantFrom("active" as const, "done" as const, "caught" as const) });
  test("always stays for a while, and never past its hour when the clock is right", () => holds(mission, ({ until, status }) => {
    const time = visibleTime({ type: "mission", text: "", status, until }, 0);
    return time > 0 && (until <= 0 || time <= until);
  }));
});

describe("the countdown", () => {
  test("adds up to the seconds that are left", () => holds(fc.integer({ min: 1, max: 40 * 86_400 }), (left) => {
    const values = splitCountdown(left).map(({ value }) => Number(value));
    const [seconds = 0, minutes = 0, hours = 0, days = 0] = values.reverse();
    return days * 86_400 + hours * 3600 + minutes * 60 + seconds === left;
  }));

  test("says one hour and two hours", () => {
    expect(splitCountdown(3600).map(({ unit }) => unit)).toEqual(["hora", "minutos", "segundos"]);
    expect(splitCountdown(7201).map(({ unit }) => unit)).toEqual(["horas", "minutos", "segundo"]);
  });
});

describe("the plan", () => {
  test("takes the hour out of each line, and leaves other lines alone", () => {
    expect(readPlan("20:00 Chegada\n\n 21h - Jantar \nTrazer gelo")).toEqual([
      { time: "20:00", text: "Chegada" }, { time: "21h", text: "Jantar" }, { time: "", text: "Trazer gelo" },
    ]);
  });
});

describe("the stage lights", () => {
  test("show 2026 or a guest's name before midnight, and 2027 after", () =>
    holds(fc.integer({ min: -HOUR, max: HOUR }), (now) => {
      const scene = chooseScene(now, 0, ["Ana", "Bruno"]);
      return now >= 0 ? scene === "2027" : scene !== "2027";
    }));
});
