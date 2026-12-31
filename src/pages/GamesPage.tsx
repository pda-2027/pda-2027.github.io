import { For, Show, type JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
import { Mafia } from "../games/Mafia.tsx";
import { Suggestions } from "../games/Suggestions.tsx";
import { Timer } from "../games/Timer.tsx";
import { useLive } from "../live/live.ts";
import { ScoreStrip } from "../live/ScoreStrip.tsx";
import { StageEnd } from "../live/StageEnd.tsx";
import { Missions } from "../live/Missions.tsx";
import { Sides } from "../live/Sides.tsx";
import { Trivia } from "../live/Trivia.tsx";
import { Winners } from "../live/Winners.tsx";
import { SoundButton } from "../sound/SoundButton.tsx";
import { addressOf, openGame, type GameId } from "../ui/navigation.ts";

interface Game {
  readonly id: GameId;
  readonly name: string;
  readonly text: string;
  readonly color: string;
  readonly play: () => JSX.Element;
}

const GAMES: readonly Game[] = [
  { id: "trivia", name: "Trivia: trends de 2026", color: "--lime", play: Trivia,
    text: "Memes, músicas, séries e tudo o que não saiu do feed este ano." },
  { id: "words", name: "Palavras em 30 segundos", color: "--amber", play: Words,
    text: "As categorias são vocês que escolhem. Só o admin vê as sugestões, para ninguém ir a pensar nelas." },
  { id: "sides", name: "De Que Lado Estás?", color: "--pink", play: Sides,
    text: "Vota em segredo antes que o tempo acabe. A minoria paga: um gole do que quiser ou um castigo à escolha da sala." },
  { id: "mafia", name: "Máfia", color: "--coral", play: Mafia,
    text: "A cidade adormece, os mafiosos acordam. De dia, todos votam em quem acham que está a mentir." },
  { id: "missions", name: "Missões secretas", color: "--violet", play: Missions,
    text: "Uma missão só tua, a noite toda. Cumpre\u2011a sem ninguém dar por isso e ganha um ponto para a equipa." },
  { id: "winners", name: "Vencedores", color: "--gold", play: Winners, text: "" },
];
/** The winners are announced by the host, and not picked on the board. */
const BOARD = GAMES.filter(({ id }) => id !== "winners");

/** You pick a game on the board, and it gets the whole stage. */
export function GamesPage(): JSX.Element {
  const live = useLive();
  const isOnBoard = (game: Game): boolean => game.id !== "missions" || live.state() !== null;
  const isAsking = (game: Game): boolean => live.state()?.stage === game.id;
  return (
    <>
      <div id="lobbyPage">
        <h1>Jogos da noite</h1>
        <p class="lead">Escolhe um jogo para o pores em palco.</p>
        <Show when={!openGame()}><ScoreStrip /></Show>
        <nav class="lobby" id="lobby" aria-label="Jogos">
          <For each={BOARD}>
            {(game) => <a class={`tile tile--${game.id}`} href={addressOf(game.id)} hidden={!isOnBoard(game)}><span class="tile-art" /><b>{game.name}</b></a>}
          </For>
        </nav>
        <Show when={live.state()?.host}><p class="board-sound"><SoundButton /></p></Show>
      </div>
      <a class="back" href="#board">Todos os jogos</a>
      <Show when={openGame()}><ScoreStrip /></Show>
      <div class="games" id="games">
        <For each={GAMES}>
          {(game) => (
            <article class="game" classList={{ "is-asking": isAsking(game) }} id={`game-${game.id}`} hidden={openGame() !== game.id} style={{ "--c": `var(${game.color})` }}>
              <h2>{game.name}</h2>
              <p>{game.text}</p>
              <Dynamic component={game.play} />
              <StageEnd game={game.id} />
            </article>
          )}
        </For>
      </div>
    </>
  );
}

function Words(): JSX.Element {
  return <><Timer /><Suggestions /></>;
}
