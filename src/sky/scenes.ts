const HOLD_MS = 3000;
const LAST_SECONDS = 10;

/**
 * What the particles spell right now. It depends only on the clock and the guest list,
 * so every phone at the party shows the same name at the same time.
 */
export function chooseScene(now: number, midnight: number, names: readonly string[]): string {
  const secondsLeft = Math.ceil((midnight - now) / 1000);
  if (secondsLeft <= 0) return "2027";
  if (secondsLeft <= LAST_SECONDS) return String(secondsLeft);
  const scenes = ["2026", ...names];
  return scenes[Math.floor(now / HOLD_MS) % scenes.length] ?? "2026";
}

export function isFinalCountdown(now: number, midnight: number): boolean {
  const left = midnight - now;
  return left > 0 && left <= LAST_SECONDS * 1000;
}
