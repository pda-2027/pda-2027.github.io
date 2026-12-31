import { createEffect, createMemo, createSignal, For, on, Show, type JSX } from "solid-js";
import { useLive } from "../live/live.ts";
import { useApi } from "../party/api-context.ts";
import { useParty } from "../party/party.ts";
import { findLeaders, TEAM_NAMES, teamColor, teamName } from "../party/teams.ts";
import type { Player } from "../party/types.ts";
import { burst } from "../ui/fireworks.ts";
import { RemoveButton } from "../ui/RemoveButton.tsx";
import { showToast } from "../ui/toast.ts";

export function TeamsPage(): JSX.Element {
  const party = useParty();
  const live = useLive();
  const teams = createMemo(() => party.data()?.teams ?? 0);
  const myTeam = (): number | null => (teams() ? party.me()?.team ?? null : null);
  const title = (): string => {
    const team = myTeam();
    return team ? `A tua equipa: ${teamName(team)}` : "Equipas";
  };
  const resetScores = (): void => {
    if (confirm("Pôr todos os pontos a zero?")) live.send({ type: "score_reset" });
  };
  return (
    <>
      <h1 id="teamsTitle">{title()}</h1>
      <p class="lead" id="teamsLead">{describeTeams(party.players().length, teams())}</p>
      <Show when={party.isHost()}><DrawForm teams={teams()} /></Show>
      <div id="teams">
        <Show when={teams()} fallback={<div class="chips"><For each={party.players()}>{(player) => <PlayerChip player={player} />}</For></div>}>
          <div class="teams">
            <For each={Array.from({ length: teams() }, (_, index) => index + 1)}>{(team) => <TeamPanel team={team} isMine={team === myTeam()} />}</For>
          </div>
        </Show>
      </div>
      <div id="scores">
        <Show when={live.state()?.host && teams() > 0}>
          <div class="row">
            <button type="button" class="btn" id="announce" onClick={() => live.send({ type: "stage", game: "winners" })}>Mostrar vencedores a todos</button>
            <button type="button" class="btn btn--line" id="scoreReset" onClick={resetScores}>Pôr os pontos a zero</button>
          </div>
        </Show>
      </div>
    </>
  );
}

function describeTeams(people: number, teams: number): string {
  if (!teams) return `${people === 1 ? "1 pessoa registada." : `${people} pessoas registadas.`} As equipas saem quando o admin fizer o sorteio.`;
  return `${people} ${people === 1 ? "pessoa" : "pessoas"} em ${teams} equipas. Quem se registar agora entra na equipa mais pequena.`;
}

function PlayerChip(props: { readonly player: Player }): JSX.Element {
  const party = useParty();
  const isMe = (): boolean => props.player.id === party.me()?.id;
  return (
    <span class="chip" classList={{ "is-me": isMe() }}>
      {props.player.name + (isMe() ? " (tu)" : "")}
      <RemoveButton what="player" id={props.player.id} label={props.player.name} />
    </span>
  );
}

/** Lights up when the team is in the lead. Without live points, everyone sees their own team lit. */
function TeamPanel(props: { readonly team: number; readonly isMine: boolean }): JSX.Element {
  const party = useParty();
  const live = useLive();
  const members = createMemo(() => party.players().filter(({ team }) => team === props.team));
  const isLit = (): boolean => {
    const state = live.state();
    return state ? findLeaders(state.scores).includes(props.team) : props.isMine;
  };
  return (
    <div class="team" classList={{ "is-mine": props.isMine, "is-lit": isLit() }} style={{ "--c": teamColor(props.team) }}>
      <h2>{teamName(props.team)}</h2>
      <div class="chips"><For each={members()}>{(player) => <PlayerChip player={player} />}</For></div>
      <div class="points"><Show when={live.state()}>{(state) => <Points team={props.team} points={state().scores[props.team - 1] ?? 0} isHost={state().host} />}</Show></div>
    </div>
  );
}

function Points(props: { readonly team: number; readonly points: number; readonly isHost: boolean }): JSX.Element {
  const live = useLive();
  const change = (delta: 1 | -1): boolean => live.send({ type: "score", team: props.team, delta });
  return (
    <>
      <b aria-label={`${props.points} pontos`}>{props.points}</b>
      <Show when={props.isHost}>
        <div class="row">
          <button type="button" class="chip" id={`score−${props.team}`} aria-label={`Tirar um ponto a ${teamName(props.team)}`} onClick={() => change(-1)}>−</button>
          <button type="button" class="chip" id={`score+${props.team}`} aria-label={`Dar um ponto a ${teamName(props.team)}`} onClick={() => change(1)}>+</button>
        </div>
      </Show>
    </>
  );
}

function DrawForm(props: { readonly teams: number }): JSX.Element {
  const party = useParty();
  const live = useLive();
  const api = useApi();
  const [count, setCount] = createSignal(2);
  const [isDrawing, setIsDrawing] = createSignal(false);
  createEffect(on(() => props.teams, (teams) => {
    if (teams) setCount(teams);
  }));
  const draw = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (party.players().length < count()) return showToast("Há menos pessoas do que equipas.");
    if (props.teams && !confirm("Sortear de novo? As equipas atuais desaparecem e os pontos voltam a zero.")) return;
    const [hostCode, teams] = [party.hostCode(), count()];
    setIsDrawing(true);
    const isDrawn = await party.act(() => api.draw(hostCode, teams), "Equipas sorteadas!");
    setIsDrawing(false);
    if (!isDrawn) return;
    if (live.isAvailable) live.send({ type: "teams_drawn" });
    burst(120);
  };
  return (
    <form class="draw host-only" id="draw" onSubmit={(event) => void draw(event)}>
      <label for="teamCount">Número de equipas</label>
      <select id="teamCount" value={count()} onChange={(event) => setCount(Number(event.currentTarget.value))}>
        <For each={TEAM_NAMES.slice(1).map((_, index) => index + 2)}>{(option) => <option value={option} selected={option === count()}>{option}</option>}</For>
      </select>
      <button class="btn" type="submit" id="drawBtn" disabled={isDrawing()}>{props.teams ? "Sortear de novo" : "Sortear"}</button>
    </form>
  );
}
