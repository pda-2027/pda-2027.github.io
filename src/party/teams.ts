export const TEAM_NAMES = ["Doze Passas", "Cuecas Azuis", "Pé Direito", "Rolha Voadora", "Última Badalada", "Ressaca Futura"] as const;
const TEAM_COLORS = ["--pink", "--cyan", "--lime", "--amber", "--violet", "--coral"] as const;

export function teamName(team: number): string {
  return TEAM_NAMES[team - 1] ?? `Equipa ${team}`;
}

export function teamColor(team: number): string {
  return `var(${TEAM_COLORS[team - 1] ?? "--gold"})`;
}

/** The teams in front: several on a draw, none while everyone is level at the start. */
export function findLeaders(scores: readonly number[]): number[] {
  const best = Math.max(...scores);
  const isUntouched = scores.every((points) => points === 0);
  return isUntouched ? [] : scores.flatMap((points, index) => (points === best ? [index + 1] : []));
}

export function describeWinners(scores: readonly number[]): string {
  const leaders = findLeaders(scores);
  const names = leaders.map(teamName);
  if (names.length === 0) return "Ninguém marcou pontos!";
  const points = Math.max(...scores);
  const total = points === 1 ? "1 ponto" : `${points} pontos`;
  return names.length === 1 ? `${names[0]} em primeiro, com ${total}!` : `Empate em primeiro, com ${total}: ${names.join(" e ")}!`;
}
