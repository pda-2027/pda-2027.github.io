import { button, el } from "../shared/dom.js";

/** Puts the points inside each team's panel and lights up every team in the lead. */
export function drawPoints({ party, state, send }) {
  const leaders = findLeaders(state.scores);
  document.querySelectorAll(".team").forEach((panel, index) => {
    panel.classList.toggle("is-lit", leaders.includes(index));
    const team = { number: index + 1, name: party.teamNames[index], points: state.scores[index] ?? 0 };
    panel.querySelector(".points").replaceChildren(...drawTeam(team, state.host, send));
  });
}

/** The positions of the teams in front: several on a draw, none while everyone is level at the start. */
export function findLeaders(scores) {
  const best = Math.max(...scores);
  const isUntouched = scores.every((points) => points === 0);
  return isUntouched ? [] : scores.flatMap((points, index) => (points === best ? [index] : []));
}

/** Without a connection the points are unknown, so the panels go back to how the app draws them. */
export function clearPoints() {
  document.querySelectorAll(".team").forEach((panel) => {
    panel.classList.toggle("is-lit", panel.classList.contains("is-mine"));
    panel.querySelector(".points").replaceChildren();
  });
}

/** The app redraws the panels on its own, and they come back empty. */
export function arePointsMissing() {
  return document.querySelector(".points:empty") !== null;
}

export function drawScoreTools({ state, send }) {
  const hasTools = state.host && state.scores.length > 0;
  return hasTools ? [button("scoreReset", "Pôr os pontos a zero", () => resetScores(send), "btn btn--line")] : [];
}

function drawTeam(team, isHost, send) {
  const points = el("b", { textContent: team.points, ariaLabel: `${team.points} pontos` });
  if (!isHost) return [points];
  return [points, el("div", { className: "row" }, scoreButton(team, -1, send), scoreButton(team, 1, send))];
}

function scoreButton(team, delta, send) {
  const [symbol, verb] = delta > 0 ? ["+", "Dar um ponto a"] : ["−", "Tirar um ponto a"];
  const change = button(`score${symbol}${team.number}`, symbol, () => send({ type: "score", team: team.number, delta }), "chip");
  change.ariaLabel = `${verb} ${team.name}`;
  return change;
}

function resetScores(send) {
  if (confirm("Pôr todos os pontos a zero?")) send({ type: "score_reset" });
}
