import { createSignal, For, Match, Show, Switch, type JSX } from "solid-js";
import { useParty } from "../party/party.ts";
import { showToast } from "../ui/toast.ts";
import { useLive } from "./live.ts";
import type { Mission, MissionOutcome } from "./protocol.ts";

const RESULT_TEXT: Readonly<Record<MissionOutcome, string>> = {
  done: "Missão cumprida! Se já tens equipa, ela ganhou um ponto.",
  caught: "Apanharam-te. Para a próxima corre melhor.",
};

export function Missions(): JSX.Element {
  const live = useLive();
  return (
    <div id="missionPlay">
      <Show when={live.state()}>
        {(state) => (
          <>
            <Show when={state().missionsOn} fallback={<p class="wait">As missões aparecem aqui quando o admin as ligar.</p>}>
              <MyMission />
            </Show>
            <Show when={state().host}><HostControls missionsOn={state().missionsOn} /></Show>
          </>
        )}
      </Show>
    </div>
  );
}

function MyMission(): JSX.Element {
  const live = useLive();
  return (
    <Show when={live.mission()} fallback={<Envelope />}>
      {(mission) => (
        <Switch>
          <Match when={mission().status === "active"}><Letter mission={mission()} /></Match>
          <Match when={mission().status !== "active"}><Result mission={mission()} /></Match>
        </Switch>
      )}
    </Show>
  );
}

function Envelope(): JSX.Element {
  const live = useLive();
  return (
    <div class="role">
      <div class="envelope" />
      <p>Tens uma missão nova a cada hora. Vê&#8209;a sem ninguém espreitar.</p>
      <button type="button" class="btn" id="missionOpen" onClick={() => live.send({ type: "mission" })}>Ver a minha missão</button>
    </div>
  );
}

function Letter(props: { readonly mission: Mission }): JSX.Element {
  const live = useLive();
  const finish = (outcome: MissionOutcome): boolean => live.send({ type: "mission_end", outcome });
  return (
    <div class="role">
      <div class="letter">
        <div>
          <p class="question">{props.mission.text}</p>
          <p>{`Tens até às ${formatHour(props.mission.until)}. Ninguém pode perceber.`}</p>
        </div>
      </div>
      <div class="row">
        <button type="button" class="btn" id="missionDone" onClick={() => finish("done")}>Consegui!</button>
        <button type="button" class="btn btn--line" id="missionCaught" onClick={() => finish("caught")}>Apanharam-me</button>
        <button type="button" class="btn btn--line" id="missionHide" onClick={() => live.hideMission()}>Esconder</button>
      </div>
    </div>
  );
}

function Result(props: { readonly mission: Mission }): JSX.Element {
  const text = (): string => (props.mission.status === "active" ? "" : RESULT_TEXT[props.mission.status]);
  return (
    <div class="role">
      <p class="question">{text()}</p>
      <p>{`A próxima chega às ${formatHour(props.mission.until)}.`}</p>
    </div>
  );
}

function formatHour(time: number): string {
  return new Date(time).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
}

function HostControls(props: { readonly missionsOn: boolean }): JSX.Element {
  const party = useParty();
  const live = useLive();
  const [chosen, setChosen] = createSignal("");
  const release = (): void => {
    const player = party.players().find(({ id }) => id === chosen());
    if (!player) return showToast("Escolhe primeiro um nome.");
    const isSent = live.send({ type: "release", player: player.id });
    if (isSent) showToast(`${player.name} já pode jogar noutro telemóvel.`);
  };
  return (
    <div class="narrator">
      <button type="button" class="btn" classList={{ "btn--line": props.missionsOn }} id="missionsToggle"
        onClick={() => live.send({ type: "missions", on: !props.missionsOn })}>
        {props.missionsOn ? "Desligar missões" : "Ligar missões"}
      </button>
      <p>Se alguém trocou de telemóvel, liberta o nome para poder jogar no novo.</p>
      <div class="deal">
        <label for="releasePlayer">Nome</label>
        <select id="releasePlayer" onChange={(event) => setChosen(event.currentTarget.value)}>
          <option value="">Escolhe um nome</option>
          <For each={party.players()}>{(player) => <option value={player.id}>{player.name}</option>}</For>
        </select>
        <button type="button" class="btn btn--line" id="releaseBtn" onClick={release}>Libertar</button>
      </div>
    </div>
  );
}
