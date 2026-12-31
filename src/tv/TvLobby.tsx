import { For, Show, type Accessor, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import { listNames } from "../party/teams.ts";
import { Sky } from "../sky/Sky.tsx";
import { splitCountdown } from "../ui/countdown.ts";
import { QrCode } from "./QrCode.tsx";

const LAST_SECONDS = 10;

interface TvLobbyProps {
  readonly secondsLeft: Accessor<number>;
  readonly online: readonly string[];
}

/** Between games: the countdown for everyone, and the way in for whoever has just arrived. */
export function TvLobby(props: TvLobbyProps): JSX.Element {
  const isFinale = (): boolean => props.secondsLeft() <= LAST_SECONDS;
  return (
    <div class="tv-lobby" classList={{ "is-finale": isFinale() }}>
      <div class="tv-countdown">
        <Sky />
        <h1>{props.secondsLeft() === 0 ? "Feliz 2027!" : "Falta isto para 2027"}</h1>
        <Show when={!isFinale()}>
          <div class="count bulbs" role="timer" aria-live="off">
            <For each={splitCountdown(props.secondsLeft())}>{({ value, unit }) => <div><b>{value}</b><span>{unit}</span></div>}</For>
          </div>
        </Show>
      </div>
      <Show when={!isFinale()}><Invitation online={props.online} /></Show>
    </div>
  );
}

function Invitation(props: { readonly online: readonly string[] }): JSX.Element {
  const party = useParty();
  const address = (): string => `${location.origin}${location.pathname}#c=${encodeURIComponent(party.phone().code)}`;
  return (
    <div class="tv-join">
      <h2>Entra na festa</h2>
      <QrCode text={address()} label="Código para entrar na festa" />
      <Show when={props.online.length > 0}><p class="tv-online"><b>{`Já ligados (${props.online.length}):`}</b>{` ${listNames(props.online)}`}</p></Show>
    </div>
  );
}
