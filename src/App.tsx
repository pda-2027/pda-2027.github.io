import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { createEffect, createSignal, For, Match, on, onCleanup, Show, Switch, untrack, type Accessor, type JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
import { config } from "./config.ts";
import { createLive, LiveContext, useLive, type Live } from "./live/live.ts";
import { Entrance } from "./pages/Entrance.tsx";
import { GamesPage } from "./pages/GamesPage.tsx";
import { HostDialog } from "./pages/HostDialog.tsx";
import { PartyPage } from "./pages/PartyPage.tsx";
import { TeamsPage } from "./pages/TeamsPage.tsx";
import { WallPage } from "./pages/WallPage.tsx";
import { ApiContext } from "./party/api-context.ts";
import { createApi, isDemo, type PartyApi } from "./party/api.ts";
import { createParty, PartyContext, useParty, type Party } from "./party/party.ts";
import { createCountdown } from "./ui/countdown.ts";
import { playSoundtrack } from "./sound/soundtrack.ts";
import { createSound, SoundContext } from "./sound/sound.ts";
import { TvScreen } from "./tv/TvScreen.tsx";
import { burst, useFireworksCanvas } from "./ui/fireworks.ts";
import { callToGame, currentTab, followAddress, goToTab, heldGame, holdOnGame, isTv, openGame, TABS, type Tab } from "./ui/navigation.ts";
import { toastText } from "./ui/toast.ts";

const LAST_SECONDS = 10;
const MIDNIGHT_BREAK_MS = 90_000;

interface AppProps {
  /** Where the party lives. Tests bring their own. */
  readonly api?: PartyApi;
}

export function App(props: AppProps): JSX.Element {
  // Retries follow the party's own rhythm, and also run when the phone wrongly thinks it is offline.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, networkMode: "always" } } });
  return <QueryClientProvider client={client}><PartyApp api={props.api ?? createApi()} /></QueryClientProvider>;
}

function PartyApp(props: Required<AppProps>): JSX.Element {
  const api = untrack(() => props.api);
  const party = createParty(api);
  const live = createLive(party, config.liveUrl);
  const secondsLeft = createCountdown();
  followAddress();
  callPlayersToMafia(party);
  celebrateMidnight(secondsLeft);
  celebrateWinners(live);
  const isMidnight = createMidnightBreak(secondsLeft);
  holdDuringGames(live, isMidnight);
  const sound = createSound();
  playSoundtrack(live, secondsLeft, sound);
  dressThePage(party, live, secondsLeft);
  return (
    <ApiContext.Provider value={api}>
      <PartyContext.Provider value={party}>
        <LiveContext.Provider value={live}><SoundContext.Provider value={sound}>
          <Show when={isDemo}>
            <p class="demo" id="demo">Modo de teste: os dados ficam só neste browser. Código da festa: <b>demo</b>. Código de admin: <b>host</b>.</p>
          </Show>
          <Switch fallback={<Entrance />}>
            <Match when={party.isOpening()}><p class="loading" id="loading" role="status">A abrir a cortina…</p></Match>
            <Match when={isTv() && party.data()}><TvScreen secondsLeft={secondsLeft} isMidnight={isMidnight()} /></Match>
            <Match when={party.me()}><Pages secondsLeft={secondsLeft} /></Match>
          </Switch>
          <Show when={toastText()}><p class="toast" id="toast" role="status">{toastText()}</p></Show>
          <canvas id="fx" aria-hidden="true" ref={useFireworksCanvas} />
        </SoundContext.Provider></LiveContext.Provider>
      </PartyContext.Provider>
    </ApiContext.Provider>
  );
}

function Pages(props: { readonly secondsLeft: Accessor<number> }): JSX.Element {
  const live = useLive();
  const pages: Readonly<Record<Tab, () => JSX.Element>> = {
    party: () => <PartyPage secondsLeft={props.secondsLeft} />,
    teams: TeamsPage,
    games: GamesPage,
    wall: WallPage,
  };
  // Every page stays in place, only hidden, so nobody loses a half-written message.
  return (
    <div class="app" id="app">
      <Header />
      <Show when={!isPlaying(live)}><TabBar /></Show>
      <main>
        <For each={TABS}>
          {({ id }) => <section id={`${id}Page`} role="tabpanel" aria-labelledby={`t-${id}`} hidden={currentTab() !== id}><Dynamic component={pages[id]} /></section>}
        </For>
      </main>
    </div>
  );
}

function Header(): JSX.Element {
  const party = useParty();
  const [isAsking, setIsAsking] = createSignal(false);
  const toggleHost = (): void => {
    if (party.isHost()) party.stopHosting();
    else setIsAsking(true);
  };
  const leave = (): void => {
    party.leave();
    window.scrollTo(0, 0);
  };
  return (
    <header class="top">
      <div class="sign sign--small" aria-label="Passagem de Ano 2027"><span>202</span><span class="flip"><i class="old">6</i><i class="new">7</i></span></div>
      <div class="who">
        <button class="me" id="me" type="button" title="Trocar de pessoa" onClick={leave}>{party.me()?.name}</button>
        <button class="me admin" id="hostBtn" type="button" onClick={toggleHost}>{party.isHost() ? "Sair de admin" : "Sou admin"}</button>
      </div>
      <HostDialog isOpen={isAsking()} onClose={() => setIsAsking(false)} />
    </header>
  );
}

function TabBar(): JSX.Element {
  const go = (tab: Tab): void => {
    goToTab(tab);
    window.scrollTo(0, 0);
  };
  const move = (event: KeyboardEvent): void => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const index = TABS.findIndex(({ id }) => id === currentTab());
    const next = TABS[(index + step + TABS.length) % TABS.length];
    if (!next) return;
    go(next.id);
    document.getElementById(`t-${next.id}`)?.focus();
  };
  return (
    <nav class="tabs" role="tablist" aria-label="Secções" onKeyDown={move}>
      <For each={TABS}>
        {({ id, name }) => (
          <button role="tab" type="button" id={`t-${id}`} aria-controls={`${id}Page`} aria-selected={currentTab() === id} tabIndex={currentTab() === id ? 0 : -1} onClick={() => go(id)}>{name}</button>
        )}
      </For>
    </nav>
  );
}

/** A new round brings its players to the game. Whoever opens the app mid-round is not interrupted. */
function callPlayersToMafia(party: Party): void {
  createEffect(on(() => party.data()?.mafia?.round, (round, before) => {
    const isNewRound = before !== undefined && round !== undefined && round !== before;
    const { narrator, players } = party.mafia();
    const me = party.me()?.id ?? "";
    if (!isNewRound || !players.includes(me)) return;
    callToGame("mafia", narrator === me ? "És o narrador da Máfia. Vê em Jogos." : "Já tens papel na Máfia. Vê em Jogos.");
  }));
}

/** While the host has a game on every phone, guests see that game and nothing else. */
function holdDuringGames(live: Live, isMidnight: Accessor<boolean>): void {
  createEffect(() => holdOnGame(isMidnight() ? null : live.heldGame()));
  onCleanup(() => holdOnGame(null));
}

/** No game stands between anyone and the countdown. */
function createMidnightBreak(secondsLeft: Accessor<number>): Accessor<boolean> {
  const [isMidnight, setIsMidnight] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  createEffect(on(() => secondsLeft() > 0 && secondsLeft() <= LAST_SECONDS, (isFinal) => {
    if (!isFinal) return;
    setIsMidnight(true);
    timer = setTimeout(() => setIsMidnight(false), MIDNIGHT_BREAK_MS);
  }));
  onCleanup(() => clearTimeout(timer));
  return isMidnight;
}

/** Brings everyone back to the countdown for the last ten seconds, once, and sets off the fireworks. */
function celebrateMidnight(secondsLeft: Accessor<number>): void {
  createEffect(on(() => secondsLeft() > 0 && secondsLeft() <= LAST_SECONDS, (isFinal) => {
    if (isFinal) goToTab("party");
  }));
  createEffect(on(() => secondsLeft() === 0, (isNewYear) => {
    if (isNewYear) launchFireworks();
  }));
}

/** Fireworks on every screen when the winners are announced. */
function celebrateWinners(live: Live): void {
  createEffect(on(() => live.state()?.stage === "winners", (isAnnounced) => {
    if (isAnnounced) launchFireworks();
  }));
}

function launchFireworks(): void {
  [0, 900, 1800].forEach((delay) => setTimeout(() => burst(160), delay));
}

/** The running game gets the whole screen. The host leaves it through the list of games. */
function isPlaying(live: Live): boolean {
  if (heldGame()) return true;
  const stage = live.state()?.stage;
  return Boolean(stage) && currentTab() === "games" && openGame() === stage;
}

/** What the stylesheet needs to know about the whole page. */
function dressThePage(party: Party, live: Live, secondsLeft: Accessor<number>): void {
  createEffect(() => {
    const isShown = isTv() && party.data() !== undefined;
    document.documentElement.classList.toggle("is-tv", isShown);
    document.body.classList.toggle("is-host", party.isHost());
    document.body.classList.toggle("at-gate", !isShown && !party.me() && !party.isOpening());
    document.body.classList.toggle("is-held", heldGame() !== null);
    document.body.classList.toggle("is-playing", isPlaying(live));
    document.body.classList.toggle("is-2027", secondsLeft() === 0);
    document.body.dataset.tab = isShown ? "games" : currentTab();
    document.body.dataset.stage = (isShown ? live.state()?.stage : openGame()) ?? "lobby";
  });
}
