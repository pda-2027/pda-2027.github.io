import { addGame, startLobby } from "./lobby.js";
import { createTimer } from "./timer.js";

document.querySelector("#game-palavras > p").after(createTimer());
[...document.querySelectorAll("#games > .game")].forEach(addGame);
startLobby();
