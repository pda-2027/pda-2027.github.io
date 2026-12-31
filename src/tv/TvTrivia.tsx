import { Match, Show, Switch, type JSX } from "solid-js";
import type { Buzz, TriviaState } from "../live/protocol.ts";
import { describeWinners, joinNames, teamColor, teamName } from "../party/teams.ts";

/** Letters that still fit in two lines at full size. */
const SHORT_QUESTION = 60;

interface TvTriviaProps {
  readonly trivia: TriviaState;
  readonly scores: readonly number[];
}

export function TvTrivia(props: TvTriviaProps): JSX.Element {
  return (
    <Show when={props.trivia.question} fallback={<div class="role"><small>Fim da trivia</small><p class="question">{describeWinners(props.scores)}</p></div>}>
      <div class="role">
        <small>{`Pergunta ${props.trivia.position + 1} de ${props.trivia.total}`}</small>
        <p class="question" classList={{ "is-long": (props.trivia.question ?? "").length > SHORT_QUESTION }}>{props.trivia.question}</p>
        <div class="tv-status">
          <Switch fallback={<Invite lockedTeams={props.trivia.lockedTeams} />}>
            <Match when={props.trivia.phase === "revealed"}>
              <p class="answer">{props.trivia.answer}</p>
              <Show when={props.trivia.buzz}>{(buzz) => <p>{`Acertou ${buzz().name}. Ponto para ${teamName(buzz().team)}!`}</p>}</Show>
            </Match>
            <Match when={props.trivia.buzz}>{(buzz) => <Answering buzz={buzz()} />}</Match>
          </Switch>
        </div>
      </div>
    </Show>
  );
}

function Invite(props: { readonly lockedTeams: readonly number[] }): JSX.Element {
  return (
    <>
      <p class="wait">Quem souber, carrega em «Eu sei!» no telemóvel.</p>
      <Show when={props.lockedTeams.length > 0}><p>{`${joinNames(props.lockedTeams.map(teamName))} já ${props.lockedTeams.length === 1 ? "falhou" : "falharam"}.`}</p></Show>
    </>
  );
}

function Answering(props: { readonly buzz: Buzz }): JSX.Element {
  return <div class="tv-buzz" style={{ "--c": teamColor(props.buzz.team) }}><b>{props.buzz.name}</b><span>{`${teamName(props.buzz.team)} responde`}</span></div>;
}
