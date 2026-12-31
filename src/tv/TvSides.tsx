import { Show, type JSX } from "solid-js";
import { Ending } from "../live/Ending.tsx";
import type { Side, SidesState } from "../live/protocol.ts";
import { findLosers, percentOf } from "../live/sides-result.ts";
import { Countdown, explainOutcome, measureLongestWord } from "../live/Sides.tsx";
import { listNames } from "../party/teams.ts";

interface TvSidesProps {
  readonly sides: SidesState;
}

export function TvSides(props: TvSidesProps): JSX.Element {
  return (
    <Show when={props.sides.phase !== "finished"} fallback={<Ending past={props.sides.past} />}>
      <div class="role">
        <small>{`Pergunta ${props.sides.round + 1} de ${props.sides.total}`}</small>
        <p class="question">{props.sides.question}</p>
        <div class="duel" style={{ "--longest-word": String(measureLongestWord(props.sides)) }}>
          <Podium side="left" sides={props.sides} />
          <Podium side="right" sides={props.sides} />
        </div>
        <div class="outcome">
          <Show when={props.sides.result} fallback={<Show when={props.sides.round + 1} keyed><Countdown sides={props.sides} /></Show>}>
            {(result) => (
              <div role="status">
                <p class="verdict">{explainOutcome(result())}</p>
                <Show when={result().missing.length > 0}><p>{`Paga por não votar: ${listNames(result().missing)}.`}</p></Show>
              </div>
            )}
          </Show>
        </div>
      </div>
    </Show>
  );
}

function Podium(props: TvSidesProps & { readonly side: Side }): JSX.Element {
  const names = (): readonly string[] => props.sides.result?.[props.side] ?? [];
  const isLoser = (): boolean => props.sides.result !== null && findLosers(props.sides.result).includes(props.side);
  return (
    <div class={`side side--${props.side}`} classList={{ "is-loser": isLoser() }}>
      <Show when={props.sides.result}>{(result) => <strong>{`${percentOf(props.side, result())}%`}</strong>}</Show>
      <b>{props.sides[props.side]}</b>
      <Show when={names().length > 0}><span class="names">{listNames(names())}</span></Show>
    </div>
  );
}
