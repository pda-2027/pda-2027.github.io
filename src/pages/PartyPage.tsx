import { createSignal, For, Show, type Accessor, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import type { PartyInfo } from "../party/types.ts";
import { Sky } from "../sky/Sky.tsx";
import { useLive } from "../live/live.ts";
import { splitCountdown } from "../ui/countdown.ts";
import { TV_ADDRESS } from "../ui/navigation.ts";
import { InfoDialog } from "./InfoDialog.tsx";
import { readPlan } from "./plan.ts";

export function PartyPage(props: { readonly secondsLeft: Accessor<number> }): JSX.Element {
  const party = useParty();
  const live = useLive();
  const [isEditing, setIsEditing] = createSignal(false);
  const isNewYear = (): boolean => props.secondsLeft() === 0;
  return (
    <>
      <Sky />
      <h1 id="countTitle">{isNewYear() ? "Feliz 2027!" : "Falta isto para 2027"}</h1>
      <Show when={!isNewYear()}>
        <div class="count bulbs" id="count" role="timer" aria-live="off">
          <For each={splitCountdown(props.secondsLeft())}>{({ value, unit }) => <div><b>{value}</b><span>{unit}</span></div>}</For>
        </div>
      </Show>
      <div id="info"><Information info={party.data()?.info ?? {}} /></div>
      <Show when={live.isAvailable}>
        <div class="info">
          <div>
            <h2>Na televisão</h2>
            <p>Abre isto no computador ou num tablet e espelha o ecrã para a TV. Todos seguem o jogo lá e respondem no telemóvel.</p>
            <a class="btn btn--line" id="openTv" href={TV_ADDRESS}>Abrir modo TV</a>
          </div>
        </div>
      </Show>
      <Show when={party.isHost()}>
        <button class="btn btn--line host-only" id="editInfo" type="button" onClick={() => setIsEditing(true)}>Editar informações</button>
      </Show>
      <InfoDialog isOpen={isEditing()} onClose={() => setIsEditing(false)} />
    </>
  );
}

function Information(props: { readonly info: PartyInfo }): JSX.Element {
  const isEmpty = (): boolean => Object.values(props.info).every((value) => !value);
  return (
    <Show when={!isEmpty()} fallback={<div class="info"><div><p class="empty">A morada e o programa aparecem aqui assim que o admin os puser.</p></div></div>}>
      <div class="info">
        <Show when={props.info.place || props.info.address}><Place info={props.info} /></Show>
        <Show when={props.info.time}><div><h2>Chegada</h2><p class="big">{props.info.time}</p></div></Show>
        <Show when={props.info.plan}>
          {(plan) => (
            <div>
              <h2>Programa</h2>
              <ul class="plan">
                <For each={readPlan(plan())}>
                  {({ time, text }) => <li><Show when={time} fallback={text}><b>{time}</b><span>{text}</span></Show></li>}
                </For>
              </ul>
            </div>
          )}
        </Show>
        <Show when={props.info.notes}><div><h2>Bom saber</h2><p class="pre">{props.info.notes}</p></div></Show>
      </div>
    </Show>
  );
}

function Place(props: { readonly info: PartyInfo }): JSX.Element {
  return (
    <div>
      <h2>Onde</h2>
      <p class="big">{props.info.place || props.info.address}</p>
      <Show when={props.info.address}>
        {(address) => (
          <>
            <Show when={props.info.place}><p>{address()}</p></Show>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address())}`} target="_blank" rel="noopener noreferrer">Abrir no mapa</a>
          </>
        )}
      </Show>
    </div>
  );
}
