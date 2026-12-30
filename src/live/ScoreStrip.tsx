import { For, Show, type JSX } from "solid-js";
import { findLeaders, teamColor, teamName } from "../party/teams.ts";
import { useLive } from "./live.ts";

/** The points of every team, always on screen during the games and changing by themselves. */
export function ScoreStrip(): JSX.Element {
  const live = useLive();
  const scores = (): readonly number[] => live.state()?.scores ?? [];
  const isLeading = (index: number): boolean => findLeaders(scores()).includes(index + 1);
  return (
    <Show when={scores().length > 0}>
      <ul class="strip" id="strip" aria-label="Pontos">
        <For each={scores().map((_, index) => index).map(String)}>
          {(_, index) => (
            <li classList={{ "is-leading": isLeading(index()) }} style={{ "--c": teamColor(index() + 1) }}>
              <span>{teamName(index() + 1)}</span>
              <Show when={String(scores()[index()] ?? 0)} keyed>{(points) => <b>{points}</b>}</Show>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}
