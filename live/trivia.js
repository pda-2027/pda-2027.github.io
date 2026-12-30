import { button, el } from "../shared/dom.js";

const WAITING_TEXT = {
  idle: "A trivia começa quando o admin quiser. Fica por perto: ganha quem carregar primeiro.",
  finished: "Fim da trivia! Os pontos estão em Equipas.",
};

// The next button lands where the last one was, so a double tap would press it too.
const DOUBLE_TAP_MS = 500;

export function drawTrivia({ party, state, send }) {
  const { trivia, host } = state;
  const isAsking = trivia.question !== null;
  return [
    isAsking ? drawQuestion(party, trivia) : drawWaiting(trivia, host),
    host ? drawHostControls(trivia, send) : drawBuzzer(party, trivia, send),
  ];
}

/** The buzzer waits on stage with its lights off. */
function drawWaiting({ phase }, host) {
  return el("div", { className: "role" },
    host ? null : el("div", { className: "buzzer is-off", ariaHidden: "true", textContent: "Eu sei!" }),
    el("p", { className: "wait", textContent: WAITING_TEXT[phase] }));
}

function drawQuestion(party, trivia) {
  return el("div", { className: "role" },
    el("small", { textContent: `Pergunta ${trivia.position + 1} de ${trivia.total}` }),
    el("p", { className: "question", textContent: trivia.question }),
    trivia.buzz ? el("p", { textContent: describeBuzz(party, trivia) }) : null,
    trivia.phase === "revealed" ? el("p", { className: "answer", textContent: trivia.answer }) : null);
}

function describeBuzz(party, { buzz, phase }) {
  const who = `${buzz.name} (${party.teamNames[buzz.team - 1]})`;
  return phase === "revealed" ? `Acertou: ${who}` : `Carregou primeiro: ${who}`;
}

function drawBuzzer(party, trivia, send) {
  if (trivia.phase !== "open") return null;
  const obstacle = findObstacle(party, trivia);
  if (obstacle) return el("p", { className: "wait", textContent: obstacle });
  const press = () => {
    navigator.vibrate?.(60);
    send({ type: "buzz", position: trivia.position });
  };
  return button("buzzer", "Eu sei!", press, "btn buzzer");
}

function findObstacle(party, trivia) {
  if (!party.me.team) return "Ainda não tens equipa. Pede ao admin para sortear.";
  if (trivia.lockedTeams.includes(party.me.team)) return "A tua equipa já falhou esta. Agora é com os outros.";
  return "";
}

function drawHostControls(trivia, send) {
  const drawnAt = performance.now();
  const step = (name) => () => {
    const isDoubleTap = performance.now() - drawnAt < DOUBLE_TAP_MS;
    if (!isDoubleTap) send({ type: "trivia", step: name, position: trivia.position });
  };
  const stop = () => confirm("Terminar a trivia? Os pontos ficam.") && step("stop")();
  const isAsking = trivia.question !== null;
  return el("div", { className: "narrator" },
    el("h3", { textContent: "Apresentador" }),
    el("p", { textContent: describeHostRole(trivia) }),
    el("div", { className: "row" },
      ...drawSteps(trivia.phase, step),
      isAsking ? button("triviaStop", "Terminar", stop, "btn btn--line") : null));
}

function describeHostRole({ phase, answer, total }) {
  if (phase === "open" || phase === "buzzed") return `Resposta, só tu a vês: ${answer}`;
  if (phase === "revealed") return "Quando estiverem prontos, avança.";
  return `São ${total} perguntas. Quem está como admin lê, vê as respostas e não joga.`;
}

function drawSteps(phase, step) {
  switch (phase) {
    case "open":
      return [button("triviaReveal", "Ninguém sabe", step("reveal"))];
    case "buzzed":
      return [button("triviaRight", "Certo", step("right")), button("triviaWrong", "Errado", step("wrong"), "btn btn--line")];
    case "revealed":
      return [button("triviaNext", "Seguinte", step("next"))];
    default:
      return [button("triviaStart", phase === "finished" ? "Jogar outra vez" : "Começar trivia", step("start"))];
  }
}
