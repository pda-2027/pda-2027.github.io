import { Show, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import type { GameId } from "../ui/navigation.ts";
import { useLive } from "./live.ts";
import type { LiveState } from "./protocol.ts";

/** Lets every phone go, for the games that do not have an end button of their own at that moment. */
export function StageEnd(props: { readonly game: GameId }): JSX.Element {
  const party = useParty();
  const live = useLive();
  const isNeeded = (state: LiveState): boolean => {
    if (!state.host || state.stage !== props.game) return false;
    if (props.game === "mafia") return party.mafia().players.length === 0;
    return props.game === "words" || props.game === "winners" || state.trivia.phase === "finished" || state.sides.phase === "finished";
  };
  return (
    <Show when={live.state()}>
      {(state) => (
        <Show when={isNeeded(state())}>
          <button type="button" class="btn btn--line stage-end" id={`end-${props.game}`} onClick={() => live.send({ type: "stage", game: null })}>Fechar jogo para todos</button>
        </Show>
      )}
    </Show>
  );
}
