// O quadro dos jogos: escolhe-se um e ele fica com o palco todo.
// O jogo aberto vive no endereço (#jogo-mafia), para o botão de voltar do telemóvel funcionar.
import { el } from "../shared/dom.js";

const PREFIX = "#jogo-";
const LOBBY = "lobby";
const cards = document.querySelector("#games");
const board = document.querySelector("#lobby");
const page = document.querySelector("#jogos");

/** Puts a game on the board. Its card must already be inside #games. */
export function addGame(card) {
  const id = idOf(card);
  const name = card.querySelector("h2").textContent;
  board.append(el("a", { className: `tile tile--${id}`, href: PREFIX + id },
    el("span", { className: "tile-art" }),
    el("b", { textContent: name })));
  setTheStage();
}

/** Takes a game off the board, or puts it back, without closing it for whoever has it open. */
export function setAvailable(id, isAvailable) {
  board.querySelector(`.tile--${id}`).hidden = !isAvailable;
}

export function openGame(id) {
  location.replace(PREFIX + id);
}

export function startLobby() {
  document.addEventListener("pda:game", ({ detail }) => openGame(detail));
  window.addEventListener("hashchange", () => {
    setTheStage();
    if (!page.hidden) window.scrollTo(0, 0);
  });
}

function setTheStage() {
  const open = findOpenCard();
  for (const card of cards.children) card.hidden = card !== open;
  document.body.dataset.stage = open ? idOf(open) : LOBBY;
}

function findOpenCard() {
  if (!location.hash.startsWith(PREFIX)) return undefined;
  const id = location.hash.slice(PREFIX.length);
  return [...cards.children].find((card) => idOf(card) === id);
}

function idOf(card) {
  return card.id.replace("game-", "");
}
