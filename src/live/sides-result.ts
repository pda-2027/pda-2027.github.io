import type { Side, SidesResult, SidesState } from "./protocol.ts";

export type Verdict = "pays" | "safe" | "out";

export function isPlaying({ phase }: SidesState): boolean {
  return phase === "open" || phase === "revealed";
}

/** The smaller side pays. On a draw both do, and when everyone agrees nobody does. */
export function findLosers({ left, right }: SidesResult): readonly Side[] {
  if (left.length === right.length) return left.length === 0 ? [] : ["left", "right"];
  const smaller: Side = left.length < right.length ? "left" : "right";
  const isEmpty = (smaller === "left" ? left : right).length === 0;
  return isEmpty ? [] : [smaller];
}

/** Whoever was there and let the time run out pays too. Whoever arrived later is out of it. */
export function judge({ mine, isIn }: SidesState, result: SidesResult): Verdict {
  if (!isIn) return "out";
  if (mine === null) return "pays";
  return findLosers(result).includes(mine) ? "pays" : "safe";
}

export function percentOf(side: Side, { left, right }: SidesResult): number {
  const total = left.length + right.length;
  if (total === 0) return 0;
  const leftPercent = Math.round((left.length / total) * 100);
  return side === "left" ? leftPercent : 100 - leftPercent;
}
