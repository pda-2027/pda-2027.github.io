import { addGame, openGame, setAvailable } from "../games/lobby.js";
import { el, redraw, toast } from "../shared/dom.js";
import { drawMissions } from "./missions.js";
import { arePointsMissing, clearPoints, drawPoints, drawScoreTools } from "./scores.js";
import { drawTrivia } from "./trivia.js";

/** The live parts of the page. Only touches what changed, so a button never vanishes under a finger. */
export class Screen {
  #boxes = createBoxes();
  #drawn = new Map();
  #wasAsking = false;

  /** `live` is null while there is no connection, or nobody is on this phone. */
  draw(live) {
    this.#drawTrivia(live);
    this.#drawMissions(live);
    this.#drawScores(live);
  }

  #drawTrivia(live) {
    const content = live && { ...peopleIn(live), trivia: live.state.trivia, host: live.state.host };
    if (this.#hasChanged("trivia", content)) redraw(this.#boxes.trivia, live ? drawTrivia(live) : drawConnecting());
    const isAsking = live !== null && live.state.trivia.question !== null;
    this.#boxes.triviaCard.classList.toggle("is-asking", isAsking);
    if (live) this.#callToTrivia(isAsking);
  }

  /** A new round brings trivia to everyone's stage. A phone that only reconnected stays where it was. */
  #callToTrivia(isAsking) {
    const isNewRound = isAsking && !this.#wasAsking;
    this.#wasAsking = isAsking;
    if (!isNewRound) return;
    openGame("trivia");
    if (document.body.dataset.tab !== "jogos") toast("A trivia começou. Vê em Jogos.");
  }

  #drawMissions(live) {
    const content = live && { ...peopleIn(live), mission: live.mission, on: live.state.missionsOn, host: live.state.host };
    if (!this.#hasChanged("missions", content)) return;
    redraw(this.#boxes.missions, live ? drawMissions(live) : []);
    setAvailable("missoes", live !== null);
  }

  #drawScores(live) {
    const content = live && { scores: live.state.scores, host: live.state.host };
    const isStale = this.#hasChanged("scores", content);
    if (isStale) redraw(this.#boxes.scores, live ? drawScoreTools(live) : []);
    if (!isStale && !arePointsMissing()) return;
    if (live) drawPoints(live);
    else clearPoints();
  }

  #hasChanged(name, content) {
    const key = JSON.stringify(content);
    if (this.#drawn.get(name) === key) return false;
    this.#drawn.set(name, key);
    return true;
  }
}

function drawConnecting() {
  return [el("p", { className: "wait", textContent: "A ligar aos jogos ao vivo…" })];
}

function peopleIn({ party }) {
  return { me: party.me, players: party.players };
}

function createBoxes() {
  const triviaCard = document.querySelector("#game-trivia");
  const trivia = el("div", { id: "triviaPlay" });
  triviaCard.append(trivia);
  return { trivia, triviaCard, missions: createMissionsCard(), scores: document.querySelector("#scores") };
}

function createMissionsCard() {
  const missions = el("div", { id: "missionPlay" });
  const card = el("article", { className: "game", id: "game-missoes" },
    el("h2", { textContent: "Missões secretas" }),
    el("p", { textContent: "Uma missão só tua, a noite toda. Cumpre\u2011a sem ninguém dar por isso e ganha um ponto para a equipa." }),
    missions);
  document.querySelector("#games").append(card);
  addGame(card);
  setAvailable("missoes", false);
  return missions;
}
