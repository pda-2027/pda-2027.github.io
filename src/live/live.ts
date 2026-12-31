import { createContext, createEffect, createMemo, createSignal, on, onCleanup, onMount, useContext, type Accessor } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import type { Party } from "../party/party.ts";
import { goToGame, goToTab, isTv } from "../ui/navigation.ts";
import { showToast } from "../ui/toast.ts";
import { Connection } from "./connection.ts";
import { createMissionView } from "./mission-view.ts";
import { explainRefusal, type Identity, type LiveState, type Mission, type PhoneMessage, type ServerMessage, type StageGame } from "./protocol.ts";

export interface Live {
  /** False when the site has no live server, so nothing about it is shown. */
  readonly isAvailable: boolean;
  /** Nothing while there is no connection, or nobody is on this phone. */
  readonly state: Accessor<LiveState | null>;
  /** The game this phone cannot leave while the host has it on every phone. The host is never held. */
  readonly heldGame: Accessor<StageGame | null>;
  readonly mission: Accessor<Mission | null>;
  hideMission(): void;
  /** Answers whether the message left. If not, the person has been told. */
  send(message: PhoneMessage): boolean;
}

const RELEASE_MS = 15_000;

/** The live games: the server decides everything, and this only keeps what it says. */
export function createLive(party: Party, url = ""): Live {
  const [store, setStore] = createStore<{ state: LiveState | null }>({ state: null });
  const mission = createMissionView();
  const connection = url ? new Connection(url, { onMessage: receive, onDrop: drop }) : null;
  const [heldGame, setHeldGame] = createSignal<StageGame | null>(null);
  let lastStage: StageGame | null = null;
  let releaseTimer: ReturnType<typeof setTimeout> | undefined;

  /** A TV is nobody, so it needs no name: only a party to show. */
  const isHere = (): boolean => (isTv() ? party.data() !== undefined : party.me() !== undefined);
  const identity = createMemo<Identity | null>(() => {
    if (!isHere()) return null;
    return isTv() ? { ...party.phone(), hostCode: "", player: "" } : { ...party.phone(), hostCode: party.hostCode() };
  });
  // What the live server needs to hear about. New posts on the wall are not its business.
  const news = createMemo(() => JSON.stringify([identity(), party.players(), party.data()?.teams]));

  createEffect(on(news, () => connection?.identify(identity())));
  createEffect(on(() => [party.me()?.id, isTv()], () => {
    mission.hide();
    lastStage = null;
    setHeldGame(null);
    if (!isHere()) setStore("state", null);
  }));
  wakeWithTheScreen(() => connection?.wake());
  onCleanup(() => {
    clearTimeout(releaseTimer);
    connection?.close();
  });

  function receive(message: ServerMessage): void {
    if (message.type === "state") follow(message);
    else if (message.type === "mission") mission.show(message);
    else if (message.type === "notice") showToast(message.text);
    else if (message.type === "refused") sayRefusal(message.code);
  }

  /** A new game takes every phone to it, wherever it was. A phone that only reconnected stays where it was. */
  function follow(state: LiveState): void {
    if (!isHere()) return;
    clearTimeout(releaseTimer);
    setStore("state", reconcile(state));
    if (isTv()) return;
    setHeldGame(state.host ? null : state.stage);
    if (state.stage === lastStage) return;
    lastStage = state.stage;
    if (!state.stage) return;
    goToTab("games");
    goToGame(state.stage);
    // Roles and teams live in the database, and nobody should wait for its next refresh.
    void party.refresh();
  }

  /** A short network failure does not send anyone out of the game. */
  function drop(): void {
    if (!store.state) return;
    setStore("state", null);
    releaseTimer = setTimeout(() => setHeldGame(null), RELEASE_MS);
  }

  function send(message: PhoneMessage): boolean {
    const isSent = connection?.send(message) ?? false;
    if (!isSent) showToast("Sem ligação aos jogos. Já estamos a tentar outra vez.");
    return isSent;
  }

  return { isAvailable: connection !== null, state: () => store.state, heldGame, mission: mission.current, hideMission: mission.hide, send };
}

function sayRefusal(code: string): void {
  const sentence = explainRefusal(code);
  if (sentence) showToast(sentence);
}

function wakeWithTheScreen(wake: () => void): void {
  const check = (): void => {
    if (document.visibilityState === "visible") wake();
  };
  onMount(() => document.addEventListener("visibilitychange", check));
  onCleanup(() => document.removeEventListener("visibilitychange", check));
}

export const LiveContext = createContext<Live>();

export function useLive(): Live {
  const live = useContext(LiveContext);
  if (!live) throw new Error("useLive needs a LiveContext");
  return live;
}
