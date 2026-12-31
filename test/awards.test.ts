import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { giveAwards } from "../src/live/awards.ts";
import type { SidesResult } from "../src/live/protocol.ts";

const NAMES = ["Ana", "Bruno", "Carla", "Duarte", "Eva"];
const round: fc.Arbitrary<SidesResult> = fc.array(fc.constantFrom("left", "right", "missing", "away"), { minLength: 5, maxLength: 5 }).map((places) => ({
  left: NAMES.filter((_, index) => places[index] === "left"),
  right: NAMES.filter((_, index) => places[index] === "right"),
  missing: NAMES.filter((_, index) => places[index] === "missing"),
}));

describe("the prizes of a game", () => {
  test("go to who paid most, who was with the majority and who voted alike", () => {
    const rounds: SidesResult[] = [
      { left: ["Ana", "Bruno", "Carla"], right: ["Duarte"], missing: [] },
      { left: ["Duarte"], right: ["Ana", "Bruno"], missing: ["Carla"] },
      { left: ["Ana", "Bruno", "Duarte"], right: ["Carla"], missing: [] },
    ];
    expect(giveAwards(rounds)).toEqual({
      payers: { names: ["Carla", "Duarte"], times: 2 },
      majority: { names: ["Ana", "Bruno"], times: 3 },
      twins: { names: ["Ana", "Bruno"], times: 3 },
    });
  });

  test("on a draw between pairs, the one that disagreed less wins", () => {
    const rounds: SidesResult[] = [
      { left: ["Ana", "Bruno"], right: ["Carla", "Duarte"], missing: [] },
      { left: ["Ana"], right: ["Bruno"], missing: ["Carla", "Duarte"] },
    ];
    expect(giveAwards(rounds).twins?.names).toEqual(["Carla", "Duarte"]);
  });

  test("are none when nobody voted", () => {
    expect(giveAwards([])).toEqual({ payers: null, majority: null, twins: null });
  });

  test("never count more questions than were played, and twins are always two", () => {
    fc.assert(fc.property(fc.array(round, { maxLength: 10 }), (rounds) => {
      const { payers, majority, twins } = giveAwards(rounds);
      for (const award of [payers, majority, twins]) {
        if (!award) continue;
        expect(award.times).toBeGreaterThan(0);
        expect(award.times).toBeLessThanOrEqual(rounds.length);
        expect(new Set(award.names).size).toBe(award.names.length);
      }
      if (twins) expect(twins.names).toHaveLength(2);
    }));
  });
});
