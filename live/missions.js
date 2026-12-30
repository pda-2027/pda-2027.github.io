import { button, el, toast } from "../shared/dom.js";

const RESULT_TEXT = {
  done: "Missão cumprida! Se já tens equipa, ela ganhou um ponto.",
  caught: "Apanharam-te. Para a próxima corre melhor.",
};

export function drawMissions({ party, state, mission, send, hide }) {
  return [
    state.missionsOn ? drawMine(mission, send, hide) : drawWaiting(),
    state.host ? drawHostControls(party, state, send) : null,
  ];
}

function drawWaiting() {
  return el("p", { className: "wait", textContent: "As missões aparecem aqui quando o admin as ligar." });
}

function drawMine(mission, send, hide) {
  if (!mission) return drawClosed(send);
  if (mission.status !== "active") return drawResult(mission);
  const finish = (outcome) => () => send({ type: "mission_end", outcome });
  const letter = el("div", { className: "letter" }, el("div", {},
    el("p", { className: "question", textContent: mission.text }),
    el("p", { textContent: `Tens até às ${formatHour(mission.until)}. Ninguém pode perceber.` })));
  return el("div", { className: "role" },
    letter,
    el("div", { className: "row" },
      button("missionDone", "Consegui!", finish("done")),
      button("missionCaught", "Apanharam-me", finish("caught"), "btn btn--line"),
      button("missionHide", "Esconder", hide, "btn btn--line")));
}

function drawClosed(send) {
  return el("div", { className: "role" },
    el("div", { className: "envelope" }),
    el("p", { textContent: "Tens uma missão nova a cada hora. Vê\u2011a sem ninguém espreitar." }),
    button("missionOpen", "Ver a minha missão", () => send({ type: "mission" })));
}

function drawResult(mission) {
  return el("div", { className: "role" },
    el("p", { className: "question", textContent: RESULT_TEXT[mission.status] }),
    el("p", { textContent: `A próxima chega às ${formatHour(mission.until)}.` }));
}

function formatHour(time) {
  return new Date(time).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
}

/** The list is drawn again whenever something changes, so it keeps the name already chosen. */
function drawNames(players) {
  const chosen = document.querySelector("#releasePlayer")?.value ?? "";
  const options = [{ id: "", name: "Escolhe um nome" }, ...players];
  const select = el("select", { id: "releasePlayer" },
    ...options.map(({ id, name }) => el("option", { value: id, textContent: name })));
  select.value = players.some(({ id }) => id === chosen) ? chosen : "";
  return select;
}

function releaseName(players, chosen, send) {
  const player = players.find(({ id }) => id === chosen);
  if (!player) return toast("Escolhe primeiro um nome.");
  const isSent = send({ type: "release", player: player.id });
  if (isSent) toast(`${player.name} já pode jogar noutro telemóvel.`);
}

function drawHostControls(party, state, send) {
  const label = state.missionsOn ? "Desligar missões" : "Ligar missões";
  const toggle = () => send({ type: "missions", on: !state.missionsOn });
  const select = drawNames(party.players);
  const release = () => releaseName(party.players, select.value, send);
  return el("div", { className: "narrator" },
    button("missionsToggle", label, toggle, state.missionsOn ? "btn btn--line" : "btn"),
    el("p", { textContent: "Se alguém trocou de telemóvel, liberta o nome para poder jogar no novo." }),
    el("div", { className: "deal" },
      el("label", { htmlFor: "releasePlayer", textContent: "Nome" }),
      select,
      button("releaseBtn", "Libertar", release, "btn btn--line")));
}
