// Jogos ao vivo: trivia com botão, missões secretas e pontos por equipa.
// O servidor decide tudo; aqui só se mostra o que ele diz. Sem `liveUrl`, nada disto aparece.
import { Screen } from "./screen.js";
import { Session } from "./session.js";

const url = window.PDA_CONFIG?.liveUrl;
if (url) startLive(url);

function startLive(url) {
  const session = new Session(url, new Screen());
  document.addEventListener("pda:state", ({ detail }) => session.meetParty(detail));
  document.addEventListener("pda:drawn", () => session.restartForNewTeams());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") session.wake();
  });
  if (window.PDA_STATE) session.meetParty(window.PDA_STATE);
}
