import { createEffect, Match, on, Show, Switch, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import { teamName } from "../party/teams.ts";
import { Connecting } from "./Connecting.tsx";
import { useLive } from "./live.ts";
import { Online } from "./Online.tsx";
import type { TriviaState, TriviaStep } from "./protocol.ts";

const WAITING_TEXT: Readonly<Record<string, string>> = {
  idle: "A trivia começa quando o admin quiser. Fica por perto: ganha quem carregar primeiro.",
  finished: "Fim da trivia! Os pontos estão em Equipas.",
};
// The next button lands where the last one was, so a double tap would press it too.
const DOUBLE_TAP_MS = 500;

interface TriviaProps {
  readonly trivia: TriviaState;
}

export function Trivia(): JSX.Element {
  const live = useLive();
  return (
    <div id="triviaPlay">
      <Show when={live.state()} fallback={<Connecting />}>
        {(state) => (
          <>
            <Show when={state().trivia.question} fallback={<Waiting trivia={state().trivia} isHost={state().host} />}>
              <Question trivia={state().trivia} />
            </Show>
            <Show when={state().host} fallback={<Buzzer trivia={state().trivia} />}>
              <HostControls trivia={state().trivia} online={state().online} />
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}

/** The buzzer waits on stage with its lights off. */
function Waiting(props: TriviaProps & { readonly isHost: boolean }): JSX.Element {
  return (
    <div class="role">
      <Show when={!props.isHost}><div class="buzzer is-off" aria-hidden="true">Eu sei!</div></Show>
      <p class="wait">{WAITING_TEXT[props.trivia.phase]}</p>
    </div>
  );
}

function Question(props: TriviaProps): JSX.Element {
  const isRevealed = (): boolean => props.trivia.phase === "revealed";
  return (
    <div class="role">
      <small>{`Pergunta ${props.trivia.position + 1} de ${props.trivia.total}`}</small>
      <p class="question">{props.trivia.question}</p>
      <Show when={props.trivia.buzz}>
        {(buzz) => <p>{`${isRevealed() ? "Acertou" : "Carregou primeiro"}: ${buzz().name} (${teamName(buzz().team)})`}</p>}
      </Show>
      <Show when={isRevealed()}><p class="answer">{props.trivia.answer}</p></Show>
    </div>
  );
}

function Buzzer(props: TriviaProps): JSX.Element {
  const party = useParty();
  const live = useLive();
  const obstacle = (): string => findObstacle(party.me()?.team ?? null, props.trivia.lockedTeams);
  const press = (): void => {
    navigator.vibrate?.(60);
    live.send({ type: "buzz", position: props.trivia.position });
  };
  return (
    <Show when={props.trivia.phase === "open"}>
      <Show when={obstacle()} fallback={<button type="button" class="btn buzzer" id="buzzer" onClick={press}>Eu sei!</button>}>
        <p class="wait">{obstacle()}</p>
      </Show>
    </Show>
  );
}

function findObstacle(team: number | null, lockedTeams: readonly number[]): string {
  if (team === null) return "Ainda não tens equipa. Pede ao admin para sortear.";
  if (lockedTeams.includes(team)) return "A tua equipa já falhou esta. Agora é com os outros.";
  return "";
}

function HostControls(props: TriviaProps & { readonly online: readonly string[] }): JSX.Element {
  const live = useLive();
  let changedAt = 0;
  createEffect(on(() => [props.trivia.phase, props.trivia.position], () => {
    changedAt = performance.now();
  }));
  const take = (step: TriviaStep): void => {
    const isDoubleTap = performance.now() - changedAt < DOUBLE_TAP_MS;
    if (!isDoubleTap) live.send({ type: "trivia", step, position: props.trivia.position });
  };
  const stop = (): void => {
    if (confirm("Terminar a trivia? Os pontos ficam.")) take("stop");
  };
  return (
    <div class="narrator">
      <h3>Apresentador</h3>
      <p>{describeHostRole(props.trivia)}</p>
      <Show when={!props.trivia.question}><Online names={props.online} /></Show>
      <div class="row">
        <Switch fallback={
          <button type="button" class="btn" id="triviaStart" onClick={() => take("start")}>
            {props.trivia.phase === "finished" ? "Jogar outra vez" : "Começar trivia"}
          </button>
        }>
          <Match when={props.trivia.phase === "open"}>
            <button type="button" class="btn" id="triviaReveal" onClick={() => take("reveal")}>Ninguém sabe</button>
          </Match>
          <Match when={props.trivia.phase === "buzzed"}>
            <button type="button" class="btn" id="triviaRight" onClick={() => take("right")}>Certo</button>
            <button type="button" class="btn btn--line" id="triviaWrong" onClick={() => take("wrong")}>Errado</button>
          </Match>
          <Match when={props.trivia.phase === "revealed"}>
            <button type="button" class="btn" id="triviaNext" onClick={() => take("next")}>Seguinte</button>
          </Match>
        </Switch>
        <Show when={props.trivia.question}>
          <button type="button" class="btn btn--line" id="triviaStop" onClick={stop}>Terminar</button>
        </Show>
      </div>
    </div>
  );
}

function describeHostRole({ phase, answer, total }: TriviaState): string {
  if (phase === "open" || phase === "buzzed") return `Resposta, só tu a vês: ${answer}`;
  if (phase === "revealed") return "Quando estiverem prontos, avança.";
  return `São ${total} perguntas. Quem está como admin lê, vê as respostas e não joga.`;
}
