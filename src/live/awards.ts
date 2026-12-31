import type { SidesResult } from "./protocol.ts";
import { findLosers } from "./sides-result.ts";

/** Who stood out in a whole game, and in how many of its questions. Several names on a draw. */
export interface Award {
  readonly names: readonly string[];
  readonly times: number;
}

export interface Awards {
  readonly payers: Award | null;
  readonly majority: Award | null;
  /** The two people who voted alike the most. */
  readonly twins: Award | null;
}

export function giveAwards(rounds: readonly SidesResult[]): Awards {
  const people = [...new Set(rounds.flatMap(({ left, right, missing }) => [...left, ...right, ...missing]))];
  return {
    payers: findMost(people, (name) => countWhere(rounds, (round) => isPaying(name, round))),
    majority: findMost(people, (name) => countWhere(rounds, (round) => isWithMost(name, round))),
    twins: findTwins(people, rounds),
  };
}

function countWhere(rounds: readonly SidesResult[], check: (round: SidesResult) => boolean): number {
  return rounds.filter(check).length;
}

/** The same rule as during the game: the smaller side pays, and so does whoever did not vote. */
function isPaying(name: string, round: SidesResult): boolean {
  return round.missing.includes(name) || findLosers(round).some((side) => round[side].includes(name));
}

function isWithMost(name: string, round: SidesResult): boolean {
  const hasVoted = round.left.includes(name) || round.right.includes(name);
  return hasVoted && !isPaying(name, round);
}

function findMost(people: readonly string[], count: (name: string) => number): Award | null {
  const counted = people.map((name) => ({ name, times: count(name) }));
  const times = Math.max(0, ...counted.map((one) => one.times));
  return times === 0 ? null : { times, names: counted.filter((one) => one.times === times).map(({ name }) => name) };
}

/** On a draw, the pair that disagreed the least wins: only one pair can be soulmates. */
function findTwins(people: readonly string[], rounds: readonly SidesResult[]): Award | null {
  const pairs = people.flatMap((one, index) => people.slice(index + 1).map((other) => ({
    names: [one, other],
    times: countWhere(rounds, ({ left, right }) => areTogether(one, other, left) || areTogether(one, other, right)),
    apart: countWhere(rounds, ({ left, right }) => areApart(one, other, left, right)),
  })));
  const [best] = pairs.sort((one, other) => other.times - one.times || one.apart - other.apart);
  return best && best.times > 0 ? { names: best.names, times: best.times } : null;
}

function areTogether(one: string, other: string, side: readonly string[]): boolean {
  return side.includes(one) && side.includes(other);
}

function areApart(one: string, other: string, left: readonly string[], right: readonly string[]): boolean {
  return (left.includes(one) && right.includes(other)) || (right.includes(one) && left.includes(other));
}
