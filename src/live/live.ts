import { createContext, createEffect, createMemo, on, onCleanup, onMount, useContext, type Accessor } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import type { Party } from "../party/party.ts";
import { callToGame, goToTab } from "../ui/navigation.ts";
import { showToast } from "../ui/toast.ts";
import { Connection } from "./connection.ts";
import { createMissionView } from "./mission-view.ts";
import { isPlaying } from "./sides-result.ts";
import { explainRefusal, type Identity, type LiveState, type Mission, type PhoneMessage, type ServerMessage } from "./protocol.ts";

export interface Live {
  /** False when the site has no live server, so nothing about it is shown. */
  readonly isAvailable: boolean;
  /** Nothing while there is no connection, or nobody is on this phone. */
  readonly state: Accessor<LiveState | null>;
  readonly mission: Accessor<Mission | null>;
  hideMission(): void;
  /** Answers whether the message left. If not, the person has been told. */
  send(message: PhoneMessage): boolean;
}

/** The live games: the server decides everything, and this only keeps what it says. */
export function createLive(party: Party, url = ""): Live {
  const [store, setStore] = createStore<{ state: LiveState | null }>({ state: null });
  const mission = createMissionView();
  const connection = url ? new Connection(url, { onMessage: receive, onDrop: () => setStore("state", null) }) : null;
  let wasAsking = false;
  let wasChoosing = false;

  const identity = createMemo<Identity | null>(() => {
    const me = party.me();
    return me ? { ...party.phone(), hostCode: party.hostCode() } : null;
  });
  // What the live server needs to hear about. New posts on the wall are not its business.
  const news = createMemo(() => JSON.stringify([identity(), party.players(), party.data()?.teams]));

  createEffect(on(news, () => connection?.identify(identity())));
  createEffect(on(() => party.me()?.id, (player) => {
    mission.hide();
    if (!player) setStore("state", null);
  }));
  wakeWithTheScreen(() => connection?.wake());
  onCleanup(() => connection?.close());

  function receive(message: ServerMessage): void {
    if (message.type === "state") follow(message);
    else if (message.type === "mission") mission.show(message);
    else if (message.type === "notice") showToast(message.text);
    else if (message.type === "refused") sayRefusal(message.code);
  }

  /** A new game goes on everyone's stage. A phone that only reconnected stays where it was. */
  function follow(state: LiveState): void {
    if (!party.me()) return;
    const isAsking = state.trivia.question !== null;
    const isNewRound = isAsking && !wasAsking;
    wasAsking = isAsking;
    const isChoosing = isPlaying(state.sides);
    const isNewGame = isChoosing && !wasChoosing;
    wasChoosing = isChoosing;
    setStore("state", reconcile(state));
    if (isNewRound) callToGame("trivia", "A trivia começou. Vê em Jogos.");
    if (isNewGame) bringToSides();
  }

  function send(message: PhoneMessage): boolean {
    const isSent = connection?.send(message) ?? false;
    if (!isSent) showToast("Sem ligação aos jogos. Já estamos a tentar outra vez.");
    return isSent;
  }

  return { isAvailable: connection !== null, state: () => store.state, mission: mission.current, hideMission: mission.hide, send };
}

/** Nobody has time to look for a question that lasts 15 seconds, so this game also brings its page. */
function bringToSides(): void {
  goToTab("games");
  callToGame("sides", "");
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
