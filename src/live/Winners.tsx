import { For, Show, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import { findLast, findLeaders, listNames, teamColor, teamName } from "../party/teams.ts";
import { useLive } from "./live.ts";

/** The points of the whole night lead here: the best team on every phone, and the last one pours. */
export function Winners(): JSX.Element {
  const party = useParty();
  const live = useLive();
  const scores = (): readonly number[] => live.state()?.scores ?? [];
  const leaders = (): number[] => findLeaders(scores());
  const membersOf = (team: number): string => listNames(party.players().filter((player) => player.team === team).map(({ name }) => name));
  return (
    <div class="role" id="winnersPlay">
      <small>{leaders().length > 1 ? "Empate! As vencedoras da noite" : "A equipa vencedora da noite"}</small>
      <div class="champions">
        <For each={leaders()} fallback={<p class="question">Ainda ninguém marcou pontos.</p>}>
          {(team) => (
            <div class="champion bulbs" style={{ "--c": teamColor(team) }}>
              <b>{teamName(team)}</b>
              <p>{membersOf(team)}</p>
            </div>
          )}
        </For>
      </div>
      <Show when={findLast(scores())}>{(team) => <p class="wait">{`${teamName(team())} serve o champanhe!`}</p>}</Show>
    </div>
  );
}
