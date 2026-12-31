import { createSignal, For, Match, onCleanup, onMount, Show, Switch, type Accessor, type JSX } from "solid-js";
import { Connecting } from "../live/Connecting.tsx";
import { useLive } from "../live/live.ts";
import { ScoreStrip } from "../live/ScoreStrip.tsx";
import { Winners } from "../live/Winners.tsx";
import { SoundButton } from "../sound/SoundButton.tsx";
import { splitCountdown } from "../ui/countdown.ts";
import { keepScreenOn } from "./screen.ts";
import { TvLobby } from "./TvLobby.tsx";
import { TvSides } from "./TvSides.tsx";
import { TvTrivia } from "./TvTrivia.tsx";
import { Timer } from "../games/Timer.tsx";

const CONTROLS_VISIBLE_MS = 8000;
/** Everyone plays these for themselves, so the teams' points would only take up room. */
const GAMES_WITHOUT_TEAMS: readonly (string | null)[] = ["sides", "mafia"];

interface TvScreenProps {
  readonly secondsLeft: Accessor<number>;
  /** The countdown goes over any game. */
  readonly isMidnight: boolean;
}

/** The show on the big screen: everyone follows it here, and answers on their own phone. */
export function TvScreen(props: TvScreenProps): JSX.Element {
  const live = useLive();
  const stage = (): string | null => (props.isMidnight ? null : live.state()?.stage ?? null);
  const hasPoints = (): boolean => !props.isMidnight && !GAMES_WITHOUT_TEAMS.includes(stage());
  keepScreenOn();
  return (
    <div class="tv" id="tv">
      <p class="tv-turn">Deita o telemóvel: assim enche a TV toda.</p>
      <TvHeader secondsLeft={props.secondsLeft} isPlaying={stage() !== null} />
      <main>
        <Show when={live.state()} fallback={<Connecting />}>
          {(state) => (
            <Switch fallback={<TvLobby secondsLeft={props.secondsLeft} online={state().online} />}>
              <Match when={stage() === "trivia"}><TvTrivia trivia={state().trivia} scores={state().scores} /></Match>
              <Match when={stage() === "sides"}><TvSides sides={state().sides} /></Match>
              <Match when={stage() === "words"}><Timer /></Match>
              <Match when={stage() === "mafia"}><TvMafia /></Match>
              <Match when={stage() === "winners"}><Winners /></Match>
            </Switch>
          )}
        </Show>
      </main>
      <Show when={hasPoints()}><ScoreStrip /></Show>
    </div>
  );
}

function TvHeader(props: { readonly secondsLeft: Accessor<number>; readonly isPlaying: boolean }): JSX.Element {
  const clock = (): string => splitCountdown(props.secondsLeft()).map(({ value }) => value).join(":");
  return (
    <header class="tv-top">
      <div class="sign sign--small" aria-label="Passagem de Ano 2027"><span>202</span><span class="flip"><i class="old">6</i><i class="new">7</i></span></div>
      <TvControls />
      <Show when={props.isPlaying && props.secondsLeft() > 0}><p class="tv-clock"><small>Faltam</small> {clock()}</p></Show>
    </header>
  );
}

/** Out of the picture during the show. They come back when someone moves the mouse or taps. */
function TvControls(): JSX.Element {
  const [isVisible, setIsVisible] = createSignal(true);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const show = (): void => {
    clearTimeout(timer);
    setIsVisible(true);
    timer = setTimeout(() => setIsVisible(false), CONTROLS_VISIBLE_MS);
  };
  onMount(() => {
    show();
    document.addEventListener("pointermove", show);
    document.addEventListener("pointerdown", show);
  });
  onCleanup(() => {
    clearTimeout(timer);
    document.removeEventListener("pointermove", show);
    document.removeEventListener("pointerdown", show);
  });
  return (
    <div class="tv-controls" classList={{ "is-hidden": !isVisible() }}>
      <SoundButton />
      <Show when={document.fullscreenEnabled}><button type="button" class="chip" id="fullscreen" onClick={() => void toggleFullscreen()}>Ecrã inteiro</button></Show>
      <a class="chip" id="leaveTv" href="#board">Sair da TV</a>
    </div>
  );
}

async function toggleFullscreen(): Promise<void> {
  if (document.fullscreenElement) return document.exitFullscreen();
  await document.documentElement.requestFullscreen();
}

function TvMafia(): JSX.Element {
  const lines = ["A cidade adormece…", "O teu papel está no telemóvel. Não o mostres a ninguém."];
  return <div class="role"><div class="badge"><b>Máfia</b></div><For each={lines}>{(line, index) => <p class={index() === 0 ? "question" : "wait"}>{line}</p>}</For></div>;
}
