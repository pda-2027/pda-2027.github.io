import { createSignal, For, onCleanup, Show, type JSX } from "solid-js";
import { useApi } from "../party/api-context.ts";
import { explain } from "../party/errors.ts";
import { useParty } from "../party/party.ts";
import type { Mission } from "../party/types.ts";
import { showToast } from "../ui/toast.ts";
import { useLive } from "./live.ts";
import { MissionApprovals } from "./MissionApprovals.tsx";

const LETTER_VISIBLE_MS = 20_000;

/** One mission for the whole night. The database keeps it, and only the host approves it. */
export function Missions(): JSX.Element {
  const live = useLive();
  const party = useParty();
  return (
    <div id="missionPlay">
      <Show when={live.state()}>
        {(state) => (
          <>
            <Show when={state().missionsOn} fallback={<p class="wait">As missões aparecem aqui quando o admin as ligar.</p>}>
              <Show when={party.me()?.id} keyed><MyMission /></Show>
            </Show>
            <Show when={state().host}><HostControls missionsOn={state().missionsOn} /></Show>
          </>
        )}
      </Show>
    </div>
  );
}

function MyMission(): JSX.Element {
  const party = useParty();
  const api = useApi();
  const [mission, setMission] = createSignal<Mission>();
  const [isAsking, setIsAsking] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));

  /** The letter hides itself, so a phone left on the table gives nothing away. */
  const hide = (): void => {
    clearTimeout(timer);
    setMission(undefined);
  };
  const show = async (ask: () => Promise<Mission>): Promise<void> => {
    setIsAsking(true);
    try {
      const answer = await ask();
      clearTimeout(timer);
      setMission(answer);
      timer = setTimeout(hide, LETTER_VISIBLE_MS);
    } catch (error) {
      showToast(explain(error));
    }
    setIsAsking(false);
  };
  const open = (): void => void show(() => api.readMission(party.phone()));
  const swap = (): void => {
    if (!confirm("Trocar de missão? Só podes trocar uma vez e não podes voltar à antiga.")) return;
    void show(() => api.swapMission(party.phone()));
  };
  return (
    <Show when={mission()} fallback={<Envelope isAsking={isAsking()} onOpen={open} />}>
      {(shown) => <Letter mission={shown()} isAsking={isAsking()} onSwap={swap} onHide={hide} />}
    </Show>
  );
}

function Envelope(props: { readonly isAsking: boolean; readonly onOpen: () => void }): JSX.Element {
  return (
    <div class="role">
      <div class="envelope" />
      <p>Tens uma só missão para a noite toda. Vê&#8209;a sem ninguém espreitar.</p>
      <button type="button" class="btn" id="missionOpen" disabled={props.isAsking} onClick={() => props.onOpen()}>Ver a minha missão</button>
    </div>
  );
}

interface LetterProps {
  readonly mission: Mission;
  readonly isAsking: boolean;
  readonly onSwap: () => void;
  readonly onHide: () => void;
}

function Letter(props: LetterProps): JSX.Element {
  const canSwap = (): boolean => !props.mission.swapped && !props.mission.approved;
  const note = (): string => {
    if (props.mission.approved) return "Missão cumprida! O admin já a aprovou.";
    return `Ninguém pode perceber. É o admin que decide se a cumpriste.${props.mission.swapped ? " Já usaste a tua troca." : ""}`;
  };
  return (
    <div class="role">
      <div class="letter">
        <div>
          <p class="question">{props.mission.text}</p>
          <p>{note()}</p>
        </div>
      </div>
      <div class="row">
        <button type="button" class="btn" id="missionHide" onClick={() => props.onHide()}>Esconder</button>
        <Show when={canSwap()}>
          <button type="button" class="btn btn--line" id="missionSwap" disabled={props.isAsking} onClick={() => props.onSwap()}>Trocar (só uma vez)</button>
        </Show>
      </div>
    </div>
  );
}

function HostControls(props: { readonly missionsOn: boolean }): JSX.Element {
  const party = useParty();
  const live = useLive();
  const api = useApi();
  const [chosen, setChosen] = createSignal("");
  const release = (): void => {
    const player = party.players().find(({ id }) => id === chosen());
    if (!player) return showToast("Escolhe primeiro um nome.");
    if (!live.send({ type: "release", player: player.id })) return;
    const hostCode = party.hostCode();
    void party.act(() => api.releaseMission(hostCode, player.id), `${player.name} já pode jogar noutro telemóvel.`);
  };
  return (
    <div class="narrator">
      <button type="button" class="btn" classList={{ "btn--line": props.missionsOn }} id="missionsToggle"
        onClick={() => live.send({ type: "missions", on: !props.missionsOn })}>
        {props.missionsOn ? "Desligar missões" : "Ligar missões"}
      </button>
      <MissionApprovals />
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
