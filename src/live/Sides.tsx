import { Show, untrack, type JSX } from "solid-js";
import { listNames } from "../party/teams.ts";
import { Connecting } from "./Connecting.tsx";
import { useLive } from "./live.ts";
import type { Side, SidesResult, SidesState, SidesStep } from "./protocol.ts";
import { Ending } from "./Ending.tsx";
import { Online } from "./Online.tsx";
import { findLosers, isPlaying, judge, percentOf, type Verdict } from "./sides-result.ts";

const VERDICTS: Readonly<Record<Verdict, string>> = { pays: "Paga!", safe: "Safaste-te!", out: "Ficaste de fora desta" };

interface SidesProps {
  readonly sides: SidesState;
}

/** De Que Lado Estás? Everyone votes in secret, the bar runs out, and the smaller side pays. */
export function Sides(): JSX.Element {
  const live = useLive();
  return (
    <div id="sidesPlay">
      <Show when={live.state()} fallback={<Connecting />}>
        {(state) => (
          <>
            <Show when={state().host && isPlaying(state().sides)}><HostControls sides={state().sides} /></Show>
            <Show when={isPlaying(state().sides)} fallback={<Waiting sides={state().sides} online={state().online} isHost={state().host} />}><Round sides={state().sides} /></Show>
          </>
        )}
      </Show>
    </div>
  );
}

interface WaitingProps extends SidesProps {
  readonly online: readonly string[];
  readonly isHost: boolean;
}

function Waiting(props: WaitingProps): JSX.Element {
  const live = useLive();
  const isOver = (): boolean => props.sides.phase === "finished";
  const start = (): void => void live.send({ type: "sides", step: "start", round: props.sides.round });
  return (
    <div class="role">
      <Show when={isOver()}><Ending past={props.sides.past} /></Show>
      <Show when={props.isHost} fallback={<Show when={!isOver()}><Podiums /></Show>}>
        <p class="wait">{isOver() ? "Há mais 10 perguntas, se quiserem." : "São 10 perguntas, e também votas. Podes começar já: quem chegar depois entra na pergunta seguinte."}</p>
        <button type="button" class="btn" id="sidesStart" onClick={start}>{isOver() ? "Jogar outra vez" : "Começar"}</button>
      </Show>
      <Show when={!isOver()}><Online names={props.online} /></Show>
    </div>
  );
}

/** The podiums wait on stage with their lights off. */
function Podiums(): JSX.Element {
  return (
    <>
      <div class="duel is-off" aria-hidden="true"><span class="side side--left">Este</span><span class="side side--right">Ou este</span></div>
      <p class="wait">Começa quando o admin quiser. Fica por perto: tens 15 segundos para cada pergunta.</p>
    </>
  );
}

function Round(props: SidesProps): JSX.Element {
  return (
    <div class="role">
      <small>{`Pergunta ${props.sides.round + 1} de ${props.sides.total}`}</small>
      <p class="question">{props.sides.question}</p>
      <div class="duel" style={{ "--longest-word": String(measureLongestWord(props.sides)) }}>
        <SideButton side="left" sides={props.sides} />
        <SideButton side="right" sides={props.sides} />
      </div>
      <div class="outcome">
        <Show when={props.sides.result} fallback={<Countdown sides={props.sides} />}>
          {(result) => <Outcome sides={props.sides} result={result()} />}
        </Show>
      </div>
    </div>
  );
}

/** Both sides shrink together until the longest word fits on one line. */
export function measureLongestWord({ left, right }: SidesState): number {
  return Math.max(...`${left} ${right}`.split(/\s+/).map((word) => word.length));
}

function SideButton(props: SidesProps & { readonly side: Side }): JSX.Element {
  const live = useLive();
  const names = (): readonly string[] => props.sides.result?.[props.side] ?? [];
  const isLoser = (): boolean => props.sides.result !== null && findLosers(props.sides.result).includes(props.side);
  const vote = (): void => {
    navigator.vibrate?.(30);
    live.send({ type: "vote", side: props.side, round: props.sides.round });
  };
  return (
    <button type="button" id={`side-${props.side}`} class={`side side--${props.side}`} classList={{ "is-loser": isLoser() }}
      aria-pressed={props.sides.mine === props.side} disabled={props.sides.phase !== "open"} onClick={vote}>
      <Show when={props.sides.result}>{(result) => <strong>{`${percentOf(props.side, result())}%`}</strong>}</Show>
      <b>{props.sides[props.side]}</b>
      <Show when={names().length > 0}><span class="names">{listNames(names())}</span></Show>
    </button>
  );
}

export function Countdown(props: SidesProps): JSX.Element {
  return (
    <>
      <Bar sides={props.sides} />
      <p>{describeVotes(props.sides.votes)}</p>
    </>
  );
}

/** Runs by itself from the moment it appears: news about other people's votes must not make it jump. */
function Bar(props: SidesProps): JSX.Element {
  const { lengthMs, remainingMs } = untrack(() => props.sides);
  return <div class="bar" role="timer" aria-label="Tempo para votar"><i style={{ "animation-duration": `${lengthMs}ms`, "animation-delay": `${remainingMs - lengthMs}ms` }} /></div>;
}

function describeVotes(votes: number): string {
  if (votes === 0) return "Ainda ninguém votou.";
  return votes === 1 ? "1 pessoa já votou." : `${votes} pessoas já votaram.`;
}

function Outcome(props: SidesProps & { readonly result: SidesResult }): JSX.Element {
  const verdict = (): Verdict => judge(props.sides, props.result);
  return (
    <div role="status">
      <p class="verdict" data-verdict={verdict()}>{VERDICTS[verdict()]}</p>
      <p>{explainOutcome(props.result)}</p>
      <Show when={props.result.missing.length > 0}><p>{`Paga por não votar: ${listNames(props.result.missing)}.`}</p></Show>
    </div>
  );
}

export function explainOutcome(result: SidesResult): string {
  const losers = findLosers(result);
  if (losers.length === 2) return "Empate: pagam os dois lados!";
  if (losers.length === 1) return "O lado mais pequeno paga.";
  return result.left.length + result.right.length === 0 ? "Ninguém votou." : "Estão todos de acordo!";
}

/** Above the question, because a long list of names would push it off a small screen. */
function HostControls(props: SidesProps): JSX.Element {
  const live = useLive();
  const take = (step: SidesStep): void => void live.send({ type: "sides", step, round: props.sides.round });
  const stop = (): void => {
    if (confirm("Terminar o jogo e mostrar como acabou?")) take("stop");
  };
  const isLast = (): boolean => props.sides.round + 1 === props.sides.total;
  return (
    <div class="steps">
      <button type="button" class="btn btn--line" id="sidesStop" onClick={stop}>Terminar</button>
      <Show when={props.sides.phase === "revealed"}>
        <button type="button" class="btn" id="sidesNext" onClick={() => take("next")}>{isLast() ? "Acabar" : "Seguinte"}</button>
      </Show>
    </div>
  );
}
